import type { TrueTypeFont } from './ttf.ts';

export type Color = readonly [number, number, number];

export interface ClipRect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface Point {
  x: number;
  y: number;
}

export function hex(code: string): Color {
  const clean = code.startsWith('#') ? code.slice(1) : code;
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

interface PolyEdge {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  dir: number;
}

/**
 * Pure-TypeScript anti-aliased 2D graphics canvas targeting deterministic PNG output.
 * Provides analytic polygon/bezier fills, stroked paths, gradients, clipping, and TTF text.
 */
export class Canvas {
  readonly width: number;
  readonly height: number;
  readonly rgb: Uint8Array;
  private readonly clipStack: ClipRect[];

  constructor(width: number, height: number, bg: Color) {
    this.width = width;
    this.height = height;
    this.rgb = new Uint8Array(width * height * 3);
    this.clipStack = [{ x0: 0, y0: 0, x1: width, y1: height }];
    this.fillRect(0, 0, width, height, bg);
  }

  private get clip(): ClipRect {
    return this.clipStack[this.clipStack.length - 1];
  }

  pushClip(x: number, y: number, w: number, h: number): void {
    const cur = this.clip;
    this.clipStack.push({
      x0: Math.max(cur.x0, Math.floor(x)),
      y0: Math.max(cur.y0, Math.floor(y)),
      x1: Math.min(cur.x1, Math.ceil(x + w)),
      y1: Math.min(cur.y1, Math.ceil(y + h)),
    });
  }

  popClip(): void {
    if (this.clipStack.length > 1) this.clipStack.pop();
  }

  blendPixel(x: number, y: number, color: Color, alpha: number): void {
    const c = this.clip;
    if (x < c.x0 || x >= c.x1 || y < c.y0 || y >= c.y1 || alpha <= 0) return;
    const idx = (y * this.width + x) * 3;
    if (alpha >= 1) {
      this.rgb[idx] = color[0];
      this.rgb[idx + 1] = color[1];
      this.rgb[idx + 2] = color[2];
      return;
    }
    const inv = 1 - alpha;
    this.rgb[idx] = Math.round(this.rgb[idx] * inv + color[0] * alpha);
    this.rgb[idx + 1] = Math.round(this.rgb[idx + 1] * inv + color[1] * alpha);
    this.rgb[idx + 2] = Math.round(this.rgb[idx + 2] * inv + color[2] * alpha);
  }

  /** Adds subtle low-entropy laid-paper lines for archival newsprint feel without bloating PNG size. */
  applyLaidPaperTexture(): void {
    const w = this.width;
    const h = this.height;
    for (let y = 0; y < h; y++) {
      if ((y & 3) !== 0) continue;
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 3;
        this.rgb[idx] = Math.max(0, this.rgb[idx] - 2);
        this.rgb[idx + 1] = Math.max(0, this.rgb[idx + 1] - 2);
        this.rgb[idx + 2] = Math.max(0, this.rgb[idx + 2] - 3);
      }
    }
  }

  fillRect(x: number, y: number, w: number, h: number, color: Color, alpha = 1): void {
    const c = this.clip;
    const x0 = Math.max(c.x0, Math.floor(x));
    const y0 = Math.max(c.y0, Math.floor(y));
    const x1 = Math.min(c.x1, Math.ceil(x + w));
    const y1 = Math.min(c.y1, Math.ceil(y + h));
    if (x1 <= x0 || y1 <= y0 || alpha <= 0) return;

    const r = color[0], g = color[1], b = color[2];
    for (let py = y0; py < y1; py++) {
      const cy = Math.min(py + 1, y + h) - Math.max(py, y);
      if (cy <= 0) continue;
      for (let px = x0; px < x1; px++) {
        const cx = Math.min(px + 1, x + w) - Math.max(px, x);
        const a = alpha * cx * cy;
        if (a <= 0) continue;
        const idx = (py * this.width + px) * 3;
        if (a >= 0.999) {
          this.rgb[idx] = r;
          this.rgb[idx + 1] = g;
          this.rgb[idx + 2] = b;
        } else {
          const inv = 1 - a;
          this.rgb[idx] = Math.round(this.rgb[idx] * inv + r * a);
          this.rgb[idx + 1] = Math.round(this.rgb[idx + 1] * inv + g * a);
          this.rgb[idx + 2] = Math.round(this.rgb[idx + 2] * inv + b * a);
        }
      }
    }
  }

  fillLinearGradientRect(
    x: number, y: number, w: number, h: number,
    topColor: Color, bottomColor: Color, horizontal = false,
  ): void {
    const c = this.clip;
    const x0 = Math.max(c.x0, Math.floor(x));
    const y0 = Math.max(c.y0, Math.floor(y));
    const x1 = Math.min(c.x1, Math.ceil(x + w));
    const y1 = Math.min(c.y1, Math.ceil(y + h));
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        const t = horizontal
          ? Math.max(0, Math.min(1, (px - x) / Math.max(1, w)))
          : Math.max(0, Math.min(1, (py - y) / Math.max(1, h)));
        const idx = (py * this.width + px) * 3;
        this.rgb[idx] = Math.round(topColor[0] + (bottomColor[0] - topColor[0]) * t);
        this.rgb[idx + 1] = Math.round(topColor[1] + (bottomColor[1] - topColor[1]) * t);
        this.rgb[idx + 2] = Math.round(topColor[2] + (bottomColor[2] - topColor[2]) * t);
      }
    }
  }

  strokeRect(x: number, y: number, w: number, h: number, thickness: number, color: Color, alpha = 1): void {
    this.fillRect(x, y, w, thickness, color, alpha);
    this.fillRect(x, y + h - thickness, w, thickness, color, alpha);
    this.fillRect(x, y + thickness, thickness, h - thickness * 2, color, alpha);
    this.fillRect(x + w - thickness, y + thickness, thickness, h - thickness * 2, color, alpha);
  }

  drawHLine(x0: number, x1: number, y: number, thickness: number, color: Color, alpha = 1): void {
    this.fillRect(x0, y - thickness * 0.5, x1 - x0, thickness, color, alpha);
  }

  drawVLine(x: number, y0: number, y1: number, thickness: number, color: Color, alpha = 1): void {
    this.fillRect(x - thickness * 0.5, y0, thickness, y1 - y0, color, alpha);
  }

  drawDoubleRule(x0: number, x1: number, y: number, color: Color, heavy = 2.4, gap = 2.4, thin = 1.0): void {
    this.fillRect(x0, y, x1 - x0, heavy, color);
    this.fillRect(x0, y + heavy + gap, x1 - x0, thin, color);
  }

  fillCircle(cx: number, cy: number, radius: number, color: Color, alpha = 1): void {
    const c = this.clip;
    const x0 = Math.max(c.x0, Math.floor(cx - radius - 1.5));
    const x1 = Math.min(c.x1, Math.ceil(cx + radius + 1.5));
    const y0 = Math.max(c.y0, Math.floor(cy - radius - 1.5));
    const y1 = Math.min(c.y1, Math.ceil(cy + radius + 1.5));
    for (let py = y0; py < y1; py++) {
      const dy = py + 0.5 - cy;
      for (let px = x0; px < x1; px++) {
        const dx = px + 0.5 - cx;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const cov = Math.max(0, Math.min(1, radius + 0.5 - dist));
        if (cov > 0) this.blendPixel(px, py, color, cov * alpha);
      }
    }
  }

  strokeCircle(cx: number, cy: number, radius: number, strokeWidth: number, color: Color, alpha = 1): void {
    const c = this.clip;
    const half = strokeWidth * 0.5;
    const outer = radius + half;
    const x0 = Math.max(c.x0, Math.floor(cx - outer - 1.5));
    const x1 = Math.min(c.x1, Math.ceil(cx + outer + 1.5));
    const y0 = Math.max(c.y0, Math.floor(cy - outer - 1.5));
    const y1 = Math.min(c.y1, Math.ceil(cy + outer + 1.5));
    for (let py = y0; py < y1; py++) {
      const dy = py + 0.5 - cy;
      for (let px = x0; px < x1; px++) {
        const dx = px + 0.5 - cx;
        const dist = Math.abs(Math.sqrt(dx * dx + dy * dy) - radius);
        const cov = Math.max(0, Math.min(1, half + 0.5 - dist));
        if (cov > 0) this.blendPixel(px, py, color, cov * alpha);
      }
    }
  }

  fillEllipse(cx: number, cy: number, rx: number, ry: number, color: Color, alpha = 1, angleRad = 0): void {
    const pts: Point[] = [];
    const steps = 40;
    const cosA = Math.cos(angleRad);
    const sinA = Math.sin(angleRad);
    for (let i = 0; i < steps; i++) {
      const t = (i / steps) * Math.PI * 2;
      const lx = Math.cos(t) * rx;
      const ly = Math.sin(t) * ry;
      pts.push({ x: cx + lx * cosA - ly * sinA, y: cy + lx * sinA + ly * cosA });
    }
    this.fillPolygon(pts, color, alpha);
  }

  drawLine(x0: number, y0: number, x1: number, y1: number, width: number, color: Color, alpha = 1): void {
    const c = this.clip;
    const half = width * 0.5;
    const minX = Math.max(c.x0, Math.floor(Math.min(x0, x1) - half - 1.5));
    const maxX = Math.min(c.x1, Math.ceil(Math.max(x0, x1) + half + 1.5));
    const minY = Math.max(c.y0, Math.floor(Math.min(y0, y1) - half - 1.5));
    const maxY = Math.min(c.y1, Math.ceil(Math.max(y0, y1) + half + 1.5));
    const vx = x1 - x0;
    const vy = y1 - y0;
    const len2 = vx * vx + vy * vy;
    for (let py = minY; py < maxY; py++) {
      const ry = py + 0.5 - y0;
      for (let px = minX; px < maxX; px++) {
        const rx = px + 0.5 - x0;
        const t = len2 > 1e-6 ? Math.max(0, Math.min(1, (rx * vx + ry * vy) / len2)) : 0;
        const dx = rx - t * vx;
        const dy = ry - t * vy;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const cov = Math.max(0, Math.min(1, half + 0.5 - dist));
        if (cov > 0) this.blendPixel(px, py, color, cov * alpha);
      }
    }
  }

  drawDashedLine(
    x0: number, y0: number, x1: number, y1: number,
    width: number, color: Color, dash = 4, gap = 3, alpha = 1,
  ): void {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const total = Math.hypot(dx, dy);
    if (total < 1e-3) return;
    const ux = dx / total;
    const uy = dy / total;
    let d = 0;
    while (d < total) {
      const segEnd = Math.min(total, d + dash);
      this.drawLine(x0 + ux * d, y0 + uy * d, x0 + ux * segEnd, y0 + uy * segEnd, width, color, alpha);
      d += dash + gap;
    }
  }

  drawPolyline(pts: readonly Point[], width: number, color: Color, alpha = 1, closed = false): void {
    for (let i = 0; i < pts.length - 1; i++) {
      this.drawLine(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y, width, color, alpha);
    }
    if (closed && pts.length > 2) {
      this.drawLine(pts[pts.length - 1].x, pts[pts.length - 1].y, pts[0].x, pts[0].y, width, color, alpha);
    }
  }

  /** Analytic oversampled anti-aliased polygon fill (non-zero winding). */
  fillPolygon(pts: readonly Point[], color: Color, alpha = 1): void {
    this.fillContours([pts], color, alpha);
  }

  fillContours(contours: readonly (readonly Point[])[], color: Color, alpha = 1): void {
    const c = this.clip;
    const edges: PolyEdge[] = [];
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;

    for (const pts of contours) {
      const n = pts.length;
      if (n < 3) continue;
      for (let i = 0; i < n; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % n];
        if (a.x < minX) minX = a.x;
        if (a.x > maxX) maxX = a.x;
        if (a.y < minY) minY = a.y;
        if (a.y > maxY) maxY = a.y;
        if (Math.abs(a.y - b.y) < 1e-6) continue;
        if (a.y < b.y) {
          edges.push({ x0: a.x, y0: a.y, x1: b.x, y1: b.y, dir: 1 });
        } else {
          edges.push({ x0: b.x, y0: b.y, x1: a.x, y1: a.y, dir: -1 });
        }
      }
    }
    if (edges.length === 0) return;

    const xStart = Math.max(c.x0, Math.floor(minX));
    const xEnd = Math.min(c.x1, Math.ceil(maxX));
    const yStart = Math.max(c.y0, Math.floor(minY));
    const yEnd = Math.min(c.y1, Math.ceil(maxY));
    if (xEnd <= xStart || yEnd <= yStart) return;

    const SUB = 4;
    const rowW = xEnd - xStart;
    const cov = new Float32Array(rowW);
    const xs: number[] = [];
    const dirs: number[] = [];

    for (let py = yStart; py < yEnd; py++) {
      cov.fill(0);
      for (let sy = 0; sy < SUB; sy++) {
        const scanY = py + (sy + 0.5) / SUB;
        xs.length = 0;
        dirs.length = 0;
        for (let i = 0; i < edges.length; i++) {
          const e = edges[i];
          if (scanY >= e.y0 && scanY < e.y1) {
            const t = (scanY - e.y0) / (e.y1 - e.y0);
            xs.push(e.x0 + t * (e.x1 - e.x0));
            dirs.push(e.dir);
          }
        }
        const m = xs.length;
        if (m < 2) continue;
        for (let a = 1; a < m; a++) {
          const kx = xs[a];
          const kd = dirs[a];
          let b = a - 1;
          while (b >= 0 && xs[b] > kx) {
            xs[b + 1] = xs[b];
            dirs[b + 1] = dirs[b];
            b--;
          }
          xs[b + 1] = kx;
          dirs[b + 1] = kd;
        }
        let winding = 0;
        for (let k = 0; k < m - 1; k++) {
          winding += dirs[k];
          if (winding !== 0) {
            const l = Math.max(xStart, xs[k]);
            const r = Math.min(xEnd, xs[k + 1]);
            if (r <= l) continue;
            const iL = Math.floor(l) - xStart;
            const iR = Math.floor(r) - xStart;
            if (iL === iR) {
              if (iL >= 0 && iL < rowW) cov[iL] += r - l;
            } else {
              if (iL >= 0 && iL < rowW) cov[iL] += (Math.floor(l) + 1) - l;
              for (let px = Math.max(0, iL + 1); px < Math.min(rowW, iR); px++) cov[px] += 1;
              if (iR >= 0 && iR < rowW) cov[iR] += r - Math.floor(r);
            }
          }
        }
      }
      const invSub = alpha / SUB;
      for (let i = 0; i < rowW; i++) {
        if (cov[i] > 0) this.blendPixel(xStart + i, py, color, Math.min(1, cov[i] * invSub));
      }
    }
  }

  /** Renders TrueType text at baseline y with optional alignment and letter tracking. */
  drawText(
    font: TrueTypeFont,
    text: string,
    x: number,
    baselineY: number,
    fontSize: number,
    color: Color,
    opts?: { align?: 'left' | 'center' | 'right'; tracking?: number; alpha?: number },
  ): number {
    const tracking = opts?.tracking ?? 0;
    const alphaScale = opts?.alpha ?? 1;
    const totalW = font.measureText(text, fontSize, tracking);
    let penX = x;
    if (opts?.align === 'center') penX = x - totalW * 0.5;
    else if (opts?.align === 'right') penX = x - totalW;

    const baseYi = Math.round(baselineY);
    let prevGid = -1;
    for (const ch of text) {
      const cp = ch.codePointAt(0) ?? 32;
      const gid = font.getGlyphId(cp);
      if (prevGid >= 0) penX += font.getKerning(prevGid, gid, fontSize) + tracking;
      const ix = Math.floor(penX);
      const fracX = penX - ix;
      const glyph = font.rasterizeGlyph(gid, fontSize, fracX);
      if (glyph.width > 0 && glyph.height > 0) {
        const gx0 = ix + glyph.xOffset;
        const gy0 = baseYi + glyph.yOffset;
        for (let py = 0; py < glyph.height; py++) {
          const rowOff = py * glyph.width;
          const dy = gy0 + py;
          for (let px = 0; px < glyph.width; px++) {
            const a = glyph.alpha[rowOff + px];
            if (a > 0) {
              this.blendPixel(gx0 + px, dy, color, (a / 255) * alphaScale);
            }
          }
        }
      }
      penX += font.getAdvance(gid, fontSize);
      prevGid = gid;
    }
    return totalW;
  }

  /** Draws wrapped text inside maxWidth and returns the baseline Y after the last line. */
  drawWrappedText(
    font: TrueTypeFont,
    text: string,
    x: number,
    firstBaselineY: number,
    fontSize: number,
    lineHeight: number,
    maxWidth: number,
    color: Color,
    opts?: { maxLines?: number; tracking?: number; align?: 'left' | 'center' | 'right' },
  ): { endY: number; lineCount: number } {
    const lines = font.wrapText(text, fontSize, maxWidth, opts?.tracking ?? 0);
    const limit = opts?.maxLines ? Math.min(lines.length, opts.maxLines) : lines.length;
    let y = firstBaselineY;
    for (let i = 0; i < limit; i++) {
      this.drawText(font, lines[i], x, y, fontSize, color, {
        align: opts?.align,
        tracking: opts?.tracking,
      });
      y += lineHeight;
    }
    return { endY: y, lineCount: limit };
  }
}
