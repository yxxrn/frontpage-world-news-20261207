import { deflateSync } from 'node:zlib';

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length, false);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  const crc = crc32(out.subarray(4, 8 + data.length));
  view.setUint32(8 + data.length, crc, false);
  return out;
}

function paethPredictor(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function scoreFiltered(row: Uint8Array): number {
  let s = 0;
  for (let i = 0; i < row.length; i++) {
    const v = row[i];
    s += v < 128 ? v : 256 - v;
  }
  return s;
}

/**
 * Encodes an opaque RGB framebuffer (width * height * 3 bytes) as a lossless PNG
 * using per-scanline adaptive filtering (None/Sub/Up/Avg/Paeth) and level-9 zlib.
 */
export function encodeRgbPng(width: number, height: number, rgb: Uint8Array): Uint8Array {
  const stride = width * 3;
  const raw = new Uint8Array((stride + 1) * height);

  const candSub = new Uint8Array(stride);
  const candUp = new Uint8Array(stride);
  const candAvg = new Uint8Array(stride);
  const candPaeth = new Uint8Array(stride);
  const zeroRow = new Uint8Array(stride);

  for (let y = 0; y < height; y++) {
    const curOff = y * stride;
    const prevOff = (y - 1) * stride;
    const cur = rgb.subarray(curOff, curOff + stride);
    const prev = y > 0 ? rgb.subarray(prevOff, prevOff + stride) : zeroRow;

    for (let x = 0; x < stride; x++) {
      const a = x >= 3 ? cur[x - 3] : 0;
      const b = prev[x];
      const c = x >= 3 ? prev[x - 3] : 0;
      const v = cur[x];
      candSub[x] = (v - a) & 0xff;
      candUp[x] = (v - b) & 0xff;
      candAvg[x] = (v - ((a + b) >> 1)) & 0xff;
      candPaeth[x] = (v - paethPredictor(a, b, c)) & 0xff;
    }

    let bestType = 0;
    let bestBuf = cur;
    let bestScore = scoreFiltered(cur);

    const s1 = scoreFiltered(candSub);
    if (s1 < bestScore) { bestScore = s1; bestType = 1; bestBuf = candSub; }
    const s2 = scoreFiltered(candUp);
    if (s2 < bestScore) { bestScore = s2; bestType = 2; bestBuf = candUp; }
    const s3 = scoreFiltered(candAvg);
    if (s3 < bestScore) { bestScore = s3; bestType = 3; bestBuf = candAvg; }
    const s4 = scoreFiltered(candPaeth);
    if (s4 < bestScore) { bestScore = s4; bestType = 4; bestBuf = candPaeth; }

    const dstOff = y * (stride + 1);
    raw[dstOff] = bestType;
    raw.set(bestBuf, dstOff + 1);
  }

  const ihdr = new Uint8Array(13);
  const ihdrView = new DataView(ihdr.buffer);
  ihdrView.setUint32(0, width, false);
  ihdrView.setUint32(4, height, false);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type: Truecolor RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = deflateSync(raw, { level: 9 });
  const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdrChunk = makeChunk('IHDR', ihdr);
  const idatChunk = makeChunk('IDAT', compressed);
  const iendChunk = makeChunk('IEND', new Uint8Array(0));

  const total = sig.length + ihdrChunk.length + idatChunk.length + iendChunk.length;
  const png = new Uint8Array(total);
  let offset = 0;
  png.set(sig, offset); offset += sig.length;
  png.set(ihdrChunk, offset); offset += ihdrChunk.length;
  png.set(idatChunk, offset); offset += idatChunk.length;
  png.set(iendChunk, offset);
  return png;
}
