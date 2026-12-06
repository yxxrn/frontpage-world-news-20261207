import { readFileSync } from 'node:fs';

interface TableEntry {
  offset: number;
  length: number;
}

interface RawPoint {
  x: number;
  y: number;
  onCurve: boolean;
}

interface GlyphOutline {
  contours: RawPoint[][];
  xMin: number;
  yMin: number;
  xMax: number;
  yMax: number;
}

export interface RasterGlyph {
  width: number;
  height: number;
  xOffset: number;
  yOffset: number;
  alpha: Uint8Array;
}

interface Edge {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  dir: number;
}

function readTag(view: DataView, off: number): string {
  return String.fromCharCode(
    view.getUint8(off),
    view.getUint8(off + 1),
    view.getUint8(off + 2),
    view.getUint8(off + 3),
  );
}

/**
 * Pure-TypeScript TrueType (.ttf) parser and oversampled analytic scanline rasterizer.
 * Supports simple and composite glyf outlines, cmap formats 4/12, hmtx metrics, and kern pairs.
 */
export class TrueTypeFont {
  private readonly view: DataView;
  private readonly tables: Map<string, TableEntry>;
  readonly unitsPerEm: number;
  readonly ascender: number;
  readonly descender: number;
  readonly lineGap: number;
  private readonly indexToLocFormat: number;
  private readonly numGlyphs: number;
  private readonly numHMetrics: number;
  private readonly cmapMap: Map<number, number>;
  private readonly kernMap: Map<number, number>;
  private readonly advanceWidths: Uint16Array;
  private readonly outlineCache: Map<number, GlyphOutline>;
  private readonly rasterCache: Map<string, RasterGlyph>;

  constructor(filePath: URL | string) {
    const buf = readFileSync(filePath);
    this.view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    this.tables = new Map();
    const numTables = this.view.getUint16(4, false);
    for (let i = 0; i < numTables; i++) {
      const base = 12 + i * 16;
      const tag = readTag(this.view, base);
      const offset = this.view.getUint32(base + 8, false);
      const length = this.view.getUint32(base + 12, false);
      this.tables.set(tag, { offset, length });
    }

    const head = this.requireTable('head');
    this.unitsPerEm = this.view.getUint16(head.offset + 18, false);
    this.indexToLocFormat = this.view.getInt16(head.offset + 50, false);

    const hhea = this.requireTable('hhea');
    this.ascender = this.view.getInt16(hhea.offset + 4, false);
    this.descender = this.view.getInt16(hhea.offset + 6, false);
    this.lineGap = this.view.getInt16(hhea.offset + 8, false);
    this.numHMetrics = this.view.getUint16(hhea.offset + 34, false);

    const maxp = this.requireTable('maxp');
    this.numGlyphs = this.view.getUint16(maxp.offset + 4, false);

    this.advanceWidths = this.parseHmtx();
    this.cmapMap = this.parseCmap();
    this.kernMap = this.parseKern();
    this.outlineCache = new Map();
    this.rasterCache = new Map();
  }

  private requireTable(tag: string): TableEntry {
    const t = this.tables.get(tag);
    if (!t) throw new Error(`Missing required TTF table: ${tag}`);
    return t;
  }

  private parseHmtx(): Uint16Array {
    const hmtx = this.requireTable('hmtx');
    const out = new Uint16Array(this.numGlyphs);
    let lastAdv = 0;
    for (let i = 0; i < this.numGlyphs; i++) {
      if (i < this.numHMetrics) {
        lastAdv = this.view.getUint16(hmtx.offset + i * 4, false);
      }
      out[i] = lastAdv;
    }
    return out;
  }

  private parseCmap(): Map<number, number> {
    const map = new Map<number, number>();
    const cmap = this.requireTable('cmap');
    const numSub = this.view.getUint16(cmap.offset + 2, false);
    let fmt4Off = -1;
    let fmt12Off = -1;
    for (let i = 0; i < numSub; i++) {
      const rec = cmap.offset + 4 + i * 8;
      const platformId = this.view.getUint16(rec, false);
      const encodingId = this.view.getUint16(rec + 2, false);
      const subOff = cmap.offset + this.view.getUint32(rec + 4, false);
      const fmt = this.view.getUint16(subOff, false);
      if (fmt === 12 && (platformId === 3 || platformId === 0)) fmt12Off = subOff;
      if (fmt === 4 && ((platformId === 3 && encodingId === 1) || platformId === 0)) fmt4Off = subOff;
    }

    if (fmt12Off >= 0) {
      const nGroups = this.view.getUint32(fmt12Off + 12, false);
      for (let i = 0; i < nGroups; i++) {
        const gOff = fmt12Off + 16 + i * 12;
        const start = this.view.getUint32(gOff, false);
        const end = this.view.getUint32(gOff + 4, false);
        const startGid = this.view.getUint32(gOff + 8, false);
        if (start > 0x10ffff) continue;
        const lim = Math.min(end, 0x3000);
        for (let cp = start; cp <= lim; cp++) {
          map.set(cp, startGid + (cp - start));
        }
      }
      if (map.size > 0) return map;
    }

    if (fmt4Off >= 0) {
      const segCount = this.view.getUint16(fmt4Off + 6, false) >> 1;
      const endCodesOff = fmt4Off + 14;
      const startCodesOff = endCodesOff + segCount * 2 + 2;
      const idDeltaOff = startCodesOff + segCount * 2;
      const idRangeOff = idDeltaOff + segCount * 2;
      for (let i = 0; i < segCount; i++) {
        const endCode = this.view.getUint16(endCodesOff + i * 2, false);
        const startCode = this.view.getUint16(startCodesOff + i * 2, false);
        const idDelta = this.view.getInt16(idDeltaOff + i * 2, false);
        const rangeOff = this.view.getUint16(idRangeOff + i * 2, false);
        if (startCode === 0xffff) break;
        for (let cp = startCode; cp <= endCode; cp++) {
          let gid = 0;
          if (rangeOff === 0) {
            gid = (cp + idDelta) & 0xffff;
          } else {
            const addr = idRangeOff + i * 2 + rangeOff + (cp - startCode) * 2;
            const raw = this.view.getUint16(addr, false);
            if (raw !== 0) gid = (raw + idDelta) & 0xffff;
          }
          if (gid !== 0) map.set(cp, gid);
        }
      }
    }
    return map;
  }

  private parseKern(): Map<number, number> {
    const map = new Map<number, number>();
    const kern = this.tables.get('kern');
    if (!kern) return map;
    const version = this.view.getUint16(kern.offset, false);
    if (version !== 0) return map;
    const nTables = this.view.getUint16(kern.offset + 2, false);
    let pos = kern.offset + 4;
    for (let t = 0; t < nTables; t++) {
      if (pos + 6 > kern.offset + kern.length) break;
      const subLen = this.view.getUint16(pos + 2, false);
      const coverage = this.view.getUint16(pos + 4, false);
      const format = coverage >> 8;
      if (format === 0 && (coverage & 1) === 1) {
        const nPairs = this.view.getUint16(pos + 6, false);
        let pOff = pos + 14;
        for (let i = 0; i < nPairs; i++) {
          const left = this.view.getUint16(pOff, false);
          const right = this.view.getUint16(pOff + 2, false);
          const val = this.view.getInt16(pOff + 4, false);
          map.set((left << 16) | right, val);
          pOff += 6;
        }
      }
      pos += subLen;
    }
    return map;
  }

  getGlyphId(codePoint: number): number {
    return this.cmapMap.get(codePoint) ?? 0;
  }

  getAdvance(glyphId: number, fontSize: number): number {
    const adv = glyphId < this.advanceWidths.length ? this.advanceWidths[glyphId] : 0;
    return (adv * fontSize) / this.unitsPerEm;
  }

  getKerning(leftGid: number, rightGid: number, fontSize: number): number {
    const val = this.kernMap.get((leftGid << 16) | rightGid);
    return val ? (val * fontSize) / this.unitsPerEm : 0;
  }

  measureText(text: string, fontSize: number, trackingPx = 0): number {
    let w = 0;
    let prev = -1;
    let count = 0;
    for (const ch of text) {
      const cp = ch.codePointAt(0) ?? 32;
      const gid = this.getGlyphId(cp);
      if (prev >= 0) {
        w += this.getKerning(prev, gid, fontSize) + trackingPx;
      }
      w += this.getAdvance(gid, fontSize);
      prev = gid;
      count++;
    }
    return count > 0 ? w : 0;
  }

  wrapText(text: string, fontSize: number, maxWidth: number, trackingPx = 0): string[] {
    const words = text.trim().split(/\s+/);
    const lines: string[] = [];
    let current = '';
    for (const word of words) {
      const candidate = current.length === 0 ? word : `${current} ${word}`;
      if (this.measureText(candidate, fontSize, trackingPx) <= maxWidth || current.length === 0) {
        current = candidate;
      } else {
        lines.push(current);
        current = word;
      }
    }
    if (current.length > 0) lines.push(current);
    return lines;
  }

  private getGlyphDataBounds(gid: number): { start: number; end: number } {
    const loca = this.requireTable('loca');
    const glyf = this.requireTable('glyf');
    if (this.indexToLocFormat === 0) {
      const s = this.view.getUint16(loca.offset + gid * 2, false) * 2;
      const e = this.view.getUint16(loca.offset + (gid + 1) * 2, false) * 2;
      return { start: glyf.offset + s, end: glyf.offset + e };
    }
    const s = this.view.getUint32(loca.offset + gid * 4, false);
    const e = this.view.getUint32(loca.offset + (gid + 1) * 4, false);
    return { start: glyf.offset + s, end: glyf.offset + e };
  }

  private getOutline(gid: number): GlyphOutline {
    const cached = this.outlineCache.get(gid);
    if (cached) return cached;

    const empty: GlyphOutline = { contours: [], xMin: 0, yMin: 0, xMax: 0, yMax: 0 };
    if (gid < 0 || gid >= this.numGlyphs) {
      this.outlineCache.set(gid, empty);
      return empty;
    }

    const { start, end } = this.getGlyphDataBounds(gid);
    if (end <= start) {
      this.outlineCache.set(gid, empty);
      return empty;
    }

    const numContours = this.view.getInt16(start, false);
    const xMin = this.view.getInt16(start + 2, false);
    const yMin = this.view.getInt16(start + 4, false);
    const xMax = this.view.getInt16(start + 6, false);
    const yMax = this.view.getInt16(start + 8, false);

    if (numContours >= 0) {
      const contours = this.parseSimpleGlyph(start + 10, numContours);
      const out: GlyphOutline = { contours, xMin, yMin, xMax, yMax };
      this.outlineCache.set(gid, out);
      return out;
    }

    // Composite glyph
    const contours: RawPoint[][] = [];
    let pos = start + 10;
    let more = true;
    while (more) {
      const flags = this.view.getUint16(pos, false);
      const compGid = this.view.getUint16(pos + 2, false);
      pos += 4;
      let arg1 = 0;
      let arg2 = 0;
      if ((flags & 1) !== 0) {
        arg1 = (flags & 2) !== 0 ? this.view.getInt16(pos, false) : this.view.getUint16(pos, false);
        arg2 = (flags & 2) !== 0 ? this.view.getInt16(pos + 2, false) : this.view.getUint16(pos + 2, false);
        pos += 4;
      } else {
        arg1 = (flags & 2) !== 0 ? this.view.getInt8(pos) : this.view.getUint8(pos);
        arg2 = (flags & 2) !== 0 ? this.view.getInt8(pos + 1) : this.view.getUint8(pos + 1);
        pos += 2;
      }
      let a = 1, b = 0, c = 0, d = 1;
      if ((flags & 8) !== 0) {
        a = d = this.view.getInt16(pos, false) / 16384;
        pos += 2;
      } else if ((flags & 64) !== 0) {
        a = this.view.getInt16(pos, false) / 16384;
        d = this.view.getInt16(pos + 2, false) / 16384;
        pos += 4;
      } else if ((flags & 128) !== 0) {
        a = this.view.getInt16(pos, false) / 16384;
        b = this.view.getInt16(pos + 2, false) / 16384;
        c = this.view.getInt16(pos + 4, false) / 16384;
        d = this.view.getInt16(pos + 6, false) / 16384;
        pos += 8;
      }
      const dx = (flags & 2) !== 0 ? arg1 : 0;
      const dy = (flags & 2) !== 0 ? arg2 : 0;
      const sub = this.getOutline(compGid);
      for (const sc of sub.contours) {
        contours.push(sc.map((p) => ({
          x: a * p.x + c * p.y + dx,
          y: b * p.x + d * p.y + dy,
          onCurve: p.onCurve,
        })));
      }
      more = (flags & 32) !== 0;
    }

    const out: GlyphOutline = { contours, xMin, yMin, xMax, yMax };
    this.outlineCache.set(gid, out);
    return out;
  }

  private parseSimpleGlyph(pos: number, numContours: number): RawPoint[][] {
    if (numContours === 0) return [];
    const endPts: number[] = [];
    for (let i = 0; i < numContours; i++) {
      endPts.push(this.view.getUint16(pos, false));
      pos += 2;
    }
    const numPoints = endPts[numContours - 1] + 1;
    const instrLen = this.view.getUint16(pos, false);
    pos += 2 + instrLen;

    const flags = new Uint8Array(numPoints);
    for (let i = 0; i < numPoints; i++) {
      const f = this.view.getUint8(pos++);
      flags[i] = f;
      if ((f & 8) !== 0) {
        const repeat = this.view.getUint8(pos++);
        for (let r = 0; r < repeat && i + 1 < numPoints; r++) {
          flags[++i] = f;
        }
      }
    }

    const xs = new Int32Array(numPoints);
    let x = 0;
    for (let i = 0; i < numPoints; i++) {
      const f = flags[i];
      if ((f & 2) !== 0) {
        const dx = this.view.getUint8(pos++);
        x += (f & 16) !== 0 ? dx : -dx;
      } else if ((f & 16) === 0) {
        x += this.view.getInt16(pos, false);
        pos += 2;
      }
      xs[i] = x;
    }

    const ys = new Int32Array(numPoints);
    let y = 0;
    for (let i = 0; i < numPoints; i++) {
      const f = flags[i];
      if ((f & 4) !== 0) {
        const dy = this.view.getUint8(pos++);
        y += (f & 32) !== 0 ? dy : -dy;
      } else if ((f & 32) === 0) {
        y += this.view.getInt16(pos, false);
        pos += 2;
      }
      ys[i] = y;
    }

    const contours: RawPoint[][] = [];
    let startIdx = 0;
    for (let c = 0; c < numContours; c++) {
      const endIdx = endPts[c];
      const pts: RawPoint[] = [];
      for (let i = startIdx; i <= endIdx; i++) {
        pts.push({ x: xs[i], y: ys[i], onCurve: (flags[i] & 1) !== 0 });
      }
      contours.push(pts);
      startIdx = endIdx + 1;
    }
    return contours;
  }

  /**
   * Rasterizes a glyph at the requested pixel size with 8x vertical oversampling
   * and exact horizontal edge coverage integration for crisp typography at all sizes.
   */
  rasterizeGlyph(gid: number, fontSize: number, subpixelX = 0): RasterGlyph {
    const subBin = Math.floor(((subpixelX % 1) + 1) % 1 * 4);
    const key = `${gid}_${Math.round(fontSize * 10)}_${subBin}`;
    const cached = this.rasterCache.get(key);
    if (cached) return cached;

    const outline = this.getOutline(gid);
    if (outline.contours.length === 0) {
      const empty: RasterGlyph = { width: 0, height: 0, xOffset: 0, yOffset: 0, alpha: new Uint8Array(0) };
      this.rasterCache.set(key, empty);
      return empty;
    }

    const scale = fontSize / this.unitsPerEm;
    const sxShift = subBin * 0.25;
    const x0 = Math.floor(outline.xMin * scale + sxShift) - 1;
    const x1 = Math.ceil(outline.xMax * scale + sxShift) + 1;
    const y0 = Math.floor(-outline.yMax * scale) - 1;
    const y1 = Math.ceil(-outline.yMin * scale) + 1;
    const width = Math.max(1, x1 - x0);
    const height = Math.max(1, y1 - y0);

    const edges: Edge[] = [];
    const addSeg = (ax: number, ay: number, bx: number, by: number): void => {
      if (Math.abs(ay - by) < 1e-6) return;
      if (ay < by) {
        edges.push({ x0: ax, y0: ay, x1: bx, y1: by, dir: 1 });
      } else {
        edges.push({ x0: bx, y0: by, x1: ax, y1: ay, dir: -1 });
      }
    };

    const flattenQuad = (
      p0x: number, p0y: number,
      p1x: number, p1y: number,
      p2x: number, p2y: number,
      depth: number,
    ): void => {
      const mx = (p0x + p2x) * 0.5;
      const my = (p0y + p2y) * 0.5;
      const dx = p1x - mx;
      const dy = p1y - my;
      if (depth >= 7 || dx * dx + dy * dy <= 0.015) {
        addSeg(p0x, p0y, p2x, p2y);
        return;
      }
      const q0x = (p0x + p1x) * 0.5;
      const q0y = (p0y + p1y) * 0.5;
      const q1x = (p1x + p2x) * 0.5;
      const q1y = (p1y + p2y) * 0.5;
      const rx = (q0x + q1x) * 0.5;
      const ry = (q0y + q1y) * 0.5;
      flattenQuad(p0x, p0y, q0x, q0y, rx, ry, depth + 1);
      flattenQuad(rx, ry, q1x, q1y, p2x, p2y, depth + 1);
    };

    for (const contour of outline.contours) {
      const n = contour.length;
      if (n < 2) continue;
      const tx = (p: RawPoint): number => p.x * scale + sxShift - x0;
      const ty = (p: RawPoint): number => -p.y * scale - y0;

      // Expand implicit midpoints so we start on an on-curve point
      const pts: RawPoint[] = [];
      let startOn = -1;
      for (let i = 0; i < n; i++) {
        if (contour[i].onCurve) { startOn = i; break; }
      }
      if (startOn === -1) {
        const firstMid: RawPoint = {
          x: (contour[n - 1].x + contour[0].x) * 0.5,
          y: (contour[n - 1].y + contour[0].y) * 0.5,
          onCurve: true,
        };
        pts.push(firstMid);
        for (let i = 0; i < n; i++) pts.push(contour[i]);
        pts.push(firstMid);
      } else {
        for (let i = 0; i < n; i++) pts.push(contour[(startOn + i) % n]);
        pts.push(contour[startOn]);
      }

      let curX = tx(pts[0]);
      let curY = ty(pts[0]);
      let i = 1;
      while (i < pts.length) {
        const p = pts[i];
        if (p.onCurve) {
          const nx = tx(p);
          const ny = ty(p);
          addSeg(curX, curY, nx, ny);
          curX = nx;
          curY = ny;
          i++;
        } else {
          const cx = tx(p);
          const cy = ty(p);
          const next = pts[i + 1];
          if (next && next.onCurve) {
            const nx = tx(next);
            const ny = ty(next);
            flattenQuad(curX, curY, cx, cy, nx, ny, 0);
            curX = nx;
            curY = ny;
            i += 2;
          } else if (next) {
            const nx = (cx + tx(next)) * 0.5;
            const ny = (cy + ty(next)) * 0.5;
            flattenQuad(curX, curY, cx, cy, nx, ny, 0);
            curX = nx;
            curY = ny;
            i++;
          } else {
            i++;
          }
        }
      }
    }

    const SUB_Y = 8;
    const alpha = new Uint8Array(width * height);
    const cov = new Float32Array(width + 1);
    const interX: number[] = [];
    const interDir: number[] = [];

    for (let py = 0; py < height; py++) {
      cov.fill(0);
      for (let sy = 0; sy < SUB_Y; sy++) {
        const scanY = py + (sy + 0.5) / SUB_Y;
        interX.length = 0;
        interDir.length = 0;
        for (let eIdx = 0; eIdx < edges.length; eIdx++) {
          const e = edges[eIdx];
          if (scanY >= e.y0 && scanY < e.y1) {
            const t = (scanY - e.y0) / (e.y1 - e.y0);
            interX.push(e.x0 + t * (e.x1 - e.x0));
            interDir.push(e.dir);
          }
        }
        const m = interX.length;
        if (m < 2) continue;
        // Insertion sort small intersection array
        for (let a = 1; a < m; a++) {
          const kx = interX[a];
          const kd = interDir[a];
          let b = a - 1;
          while (b >= 0 && interX[b] > kx) {
            interX[b + 1] = interX[b];
            interDir[b + 1] = interDir[b];
            b--;
          }
          interX[b + 1] = kx;
          interDir[b + 1] = kd;
        }
        let winding = 0;
        for (let k = 0; k < m - 1; k++) {
          winding += interDir[k];
          if (winding !== 0) {
            const segL = Math.max(0, interX[k]);
            const segR = Math.min(width, interX[k + 1]);
            if (segR <= segL) continue;
            const iL = Math.floor(segL);
            const iR = Math.floor(segR);
            if (iL === iR) {
              if (iL < width) cov[iL] += segR - segL;
            } else {
              if (iL < width) cov[iL] += (iL + 1) - segL;
              for (let px = iL + 1; px < iR && px < width; px++) cov[px] += 1;
              if (iR < width) cov[iR] += segR - iR;
            }
          }
        }
      }
      const rowOff = py * width;
      const invSub = 1 / SUB_Y;
      // Subtle stem darkening for crisp print legibility at small sizes
      const stemGamma = fontSize <= 15 ? 0.80 : fontSize <= 22 ? 0.88 : 0.94;
      for (let px = 0; px < width; px++) {
        const c = Math.min(1, cov[px] * invSub);
        if (c > 0) {
          alpha[rowOff + px] = Math.round(Math.pow(c, stemGamma) * 255);
        }
      }
    }

    const res: RasterGlyph = { width, height, xOffset: x0, yOffset: y0, alpha };
    this.rasterCache.set(key, res);
    return res;
  }
}
