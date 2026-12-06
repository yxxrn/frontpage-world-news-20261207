import { Canvas, hex } from './canvas.ts';
import type { Color, Point } from './canvas.ts';
import type { TrueTypeFont } from './ttf.ts';
import type { IllustrationKind } from './edition.ts';

export interface FontPack {
  readonly displayBold: TrueTypeFont;
  readonly headlineBold: TrueTypeFont;
  readonly serifRegular: TrueTypeFont;
  readonly serifItalic: TrueTypeFont;
  readonly sansBold: TrueTypeFont;
  readonly sansSemiBold: TrueTypeFont;
  readonly sansRegular: TrueTypeFont;
}

const C_INK = hex('#141517');
const C_SLATE = hex('#2B3F56');
const C_NAVY = hex('#1C3658');
const C_CRIMSON = hex('#A61C1F');
const C_CRIMSON_SOFT = hex('#D15255');
const C_SEA = hex('#D6E2EB');
const C_SEA_DEEP = hex('#B9CDE0');
const C_LAND = hex('#EDE6D6');
const C_LAND_DARK = hex('#DDD2BC');
const C_PAPER = hex('#FAF8F3');
const C_PANEL = hex('#F2EEE4');
const C_RULE = hex('#BDB5A6');
const C_GOLD = hex('#B78B36');

function scalePts(pts: readonly (readonly [number, number])[], x: number, y: number, w: number, h: number): Point[] {
  return pts.map(([u, v]) => ({ x: x + u * w, y: y + v * h }));
}

function drawPlateFrame(c: Canvas, x: number, y: number, w: number, h: number): void {
  c.strokeRect(x, y, w, h, 1, C_INK, 0.85);
}

/** Plate 1: Cartographic editorial map of the Middle East — Dead Sea Summit, Gaza & Strait of Hormuz. */
function drawMiddleEastMap(c: Canvas, f: FontPack, x: number, y: number, w: number, h: number): void {
  c.pushClip(x, y, w, h);
  c.fillLinearGradientRect(x, y, w, h, C_SEA, C_SEA_DEEP, false);

  // Subtle lat/lon cartographic graticule
  for (let i = 1; i < 6; i++) {
    c.drawVLine(x + (w * i) / 6, y, y + h, 0.7, C_SLATE, 0.14);
  }
  for (let j = 1; j < 4; j++) {
    c.drawHLine(x, x + w, y + (h * j) / 4, 0.7, C_SLATE, 0.14);
  }

  // Stylized Levant / Jordan / Arabian Peninsula landmass
  const arabia = scalePts([
    [0.08, 0.0], [0.50, 0.0], [0.56, 0.16], [0.62, 0.34], [0.67, 0.45],
    [0.74, 0.56], [0.80, 0.62], [0.87, 0.65], [0.95, 0.72], [0.93, 0.88],
    [0.74, 1.0], [0.18, 1.0], [0.16, 0.78], [0.12, 0.58], [0.16, 0.48],
    [0.18, 0.38], [0.16, 0.25], [0.14, 0.12],
  ], x, y, w, h);
  c.fillPolygon(arabia, C_LAND);
  c.drawPolyline(arabia, 1.1, C_SLATE, 0.55, true);

  // Stylized Iran / Zagros landmass north-east of the Persian Gulf
  const iran = scalePts([
    [0.54, 0.0], [1.0, 0.0], [1.0, 0.53], [0.91, 0.51], [0.83, 0.47],
    [0.78, 0.52], [0.71, 0.42], [0.63, 0.30], [0.58, 0.14],
  ], x, y, w, h);
  c.fillPolygon(iran, C_LAND_DARK);
  c.drawPolyline(iran, 1.1, C_SLATE, 0.55, true);

  // Stylized Egypt / Sinai west coast
  const sinai = scalePts([
    [0.0, 0.38], [0.14, 0.40], [0.13, 0.54], [0.15, 0.78], [0.10, 1.0], [0.0, 1.0],
  ], x, y, w, h);
  c.fillPolygon(sinai, C_LAND_DARK);
  c.drawPolyline(sinai, 1.0, C_SLATE, 0.45, true);

  // Subtle hatching inside Iran plateau for classic print-map texture
  for (let i = 0; i < 10; i++) {
    const sx = x + w * (0.63 + i * 0.036);
    c.drawLine(sx, y + 6, sx + 18, y + 24, 0.7, C_SLATE, 0.16);
  }

  // Persian Gulf & Strait of Hormuz maritime shipping corridor dashed line
  const lane = scalePts([
    [0.64, 0.36], [0.71, 0.47], [0.79, 0.55], [0.86, 0.57], [0.95, 0.62],
  ], x, y, w, h);
  for (let i = 0; i < lane.length - 1; i++) {
    c.drawDashedLine(lane[i].x, lane[i].y, lane[i + 1].x, lane[i + 1].y, 1.4, C_NAVY, 4, 3, 0.75);
  }

  // Water body & regional cartographic labels
  c.drawText(f.sansSemiBold, 'MED. SEA', x + 5, y + 66, 8.4, C_SLATE, { tracking: 0.25, alpha: 0.85 });
  c.drawText(f.sansSemiBold, 'JORDAN', x + w * 0.25, y + h * 0.52, 9.0, C_SLATE, { tracking: 0.7, alpha: 0.65 });
  c.drawText(f.sansSemiBold, 'IRAN', x + w * 0.82, y + h * 0.26, 9.5, C_SLATE, { tracking: 1.0, alpha: 0.65 });
  c.drawText(f.sansSemiBold, 'ARABIAN PENINSULA', x + w * 0.24, y + h * 0.84, 9.0, C_SLATE, { tracking: 0.7, alpha: 0.55 });
  c.drawText(f.sansSemiBold, 'PERSIAN GULF', x + w * 0.44, y + h * 0.61, 9.2, C_NAVY, { tracking: 0.3, alpha: 0.88 });

  // Marker 1: GAZA (alert ring)
  const gazaX = x + w * 0.165;
  const gazaY = y + h * 0.34;
  c.fillCircle(gazaX, gazaY, 7.5, C_CRIMSON, 0.2);
  c.strokeCircle(gazaX, gazaY, 7.5, 1.1, C_CRIMSON, 0.85);
  c.fillCircle(gazaX, gazaY, 3.0, C_CRIMSON);
  const gazaBoxX = x + 8;
  const gazaBoxY = y + 18;
  c.drawLine(gazaBoxX + 46, gazaBoxY + 17, gazaX - 1, gazaY - 7, 1.0, C_CRIMSON);
  c.fillRect(gazaBoxX, gazaBoxY, 54, 17, C_PAPER, 0.94);
  c.strokeRect(gazaBoxX, gazaBoxY, 54, 17, 0.8, C_CRIMSON, 0.8);
  c.drawText(f.sansBold, 'GAZA', gazaBoxX + 27, gazaBoxY + 12, 10.2, C_CRIMSON, { align: 'center', tracking: 0.5 });

  // Marker 2: DEAD SEA, JORDAN — IHL SUMMIT (primary focal beacon)
  const deadX = x + w * 0.235;
  const deadY = y + h * 0.38;
  c.fillCircle(deadX, deadY, 11, C_NAVY, 0.18);
  c.strokeCircle(deadX, deadY, 11, 1.3, C_NAVY, 0.9);
  c.fillCircle(deadX, deadY, 4.2, C_NAVY);
  // White cross inside navy beacon for ICRC / IHL summit
  c.fillRect(deadX - 2.6, deadY - 0.9, 5.2, 1.8, C_PAPER);
  c.fillRect(deadX - 0.9, deadY - 2.6, 1.8, 5.2, C_PAPER);
  // Callout label box for Dead Sea Summit
  c.drawLine(deadX + 8, deadY - 7, deadX + 26, deadY - 28, 1.2, C_NAVY);
  const bx = x + w * 0.26;
  const by = y + h * 0.07;
  c.fillRect(bx, by, 140, 32, C_NAVY, 0.95);
  c.drawText(f.sansBold, 'DEAD SEA, JORDAN', bx + 7, by + 13, 10.5, C_PAPER, { tracking: 0.4 });
  c.drawText(f.sansSemiBold, '100+ NATIONS IHL SUMMIT', bx + 7, by + 26, 9.5, hex('#E8D7B0'), { tracking: 0.2 });

  // Marker 3: STRAIT OF HORMUZ (tanker fire & hazard alert)
  const hormX = x + w * 0.835;
  const hormY = y + h * 0.565;
  c.fillCircle(hormX, hormY, 12, C_CRIMSON, 0.22);
  c.strokeCircle(hormX, hormY, 12, 1.3, C_CRIMSON, 0.9);
  c.strokeCircle(hormX, hormY, 17, 0.9, C_CRIMSON, 0.45);
  // Stylized miniature oil tanker silhouette inside Hormuz
  const hull: Point[] = [
    { x: hormX - 8, y: hormY + 1 },
    { x: hormX + 8, y: hormY + 1 },
    { x: hormX + 6, y: hormY + 5 },
    { x: hormX - 7, y: hormY + 5 },
  ];
  c.fillPolygon(hull, C_INK);
  c.fillRect(hormX - 5, hormY - 3, 4, 4, C_INK);
  // Flame / smoke plume
  c.fillCircle(hormX + 2, hormY - 3, 3.2, C_CRIMSON);
  c.fillCircle(hormX + 5, hormY - 7, 3.5, hex('#5A5F66'), 0.65);

  // Hormuz callout badge in bottom right
  const hx = x + w - 144;
  const hy = y + h - 38;
  c.drawLine(hormX - 4, hormY + 12, hx + 68, hy, 1.1, C_CRIMSON);
  c.fillRect(hx, hy, 136, 30, C_PAPER, 0.95);
  c.strokeRect(hx, hy, 136, 30, 1.0, C_CRIMSON);
  c.drawText(f.sansBold, 'STRAIT OF HORMUZ', hx + 7, hy + 12.5, 10.2, C_CRIMSON, { tracking: 0.3 });
  c.drawText(f.sansSemiBold, 'TANKER FIRES · ALERT', hx + 7, hy + 24.5, 9.5, C_INK, { tracking: 0.2 });

  // Clean compass rose in lower-left corner
  const cx = x + 22;
  const cy = y + h - 22;
  c.fillCircle(cx, cy, 12, C_PAPER, 0.85);
  c.strokeCircle(cx, cy, 12, 0.9, C_SLATE, 0.7);
  c.fillPolygon([{ x: cx, y: cy - 9 }, { x: cx + 3, y: cy }, { x: cx, y: cy - 2 }, { x: cx - 3, y: cy }], C_INK);
  c.fillPolygon([{ x: cx, y: cy + 9 }, { x: cx + 3, y: cy }, { x: cx, y: cy + 2 }, { x: cx - 3, y: cy }], C_SLATE, 0.45);
  c.drawText(f.sansBold, 'N', cx, cy - 13, 8.5, C_INK, { align: 'center' });

  c.popClip();
  drawPlateFrame(c, x, y, w, h);
}

/** Plate 2: NASA Nancy Grace Roman Space Telescope — 100x Hubble Infrared Wide-Field Plate. */
function drawRomanTelescope(c: Canvas, f: FontPack, x: number, y: number, w: number, h: number): void {
  c.pushClip(x, y, w, h);
  c.fillLinearGradientRect(x, y, w, h, hex('#0B1324'), hex('#1A2A48'), false);

  // Soft infrared nebula clouds
  c.fillEllipse(x + w * 0.34, y + h * 0.45, w * 0.28, h * 0.32, hex('#2B4B7C'), 0.34, -0.25);
  c.fillEllipse(x + w * 0.62, y + h * 0.38, w * 0.22, h * 0.26, hex('#8A4A38'), 0.24, 0.35);
  c.fillEllipse(x + w * 0.46, y + h * 0.58, w * 0.18, h * 0.16, hex('#D19A52'), 0.18, -0.15);

  // Deterministic deep-field starfield
  for (let i = 0; i < 85; i++) {
    let s = Math.imul((i + 17) * 2654435761, 1597334677);
    const sx = x + 6 + (((s >>> 0) % 1000) / 1000) * (w - 12);
    s = Math.imul(s ^ (s >>> 13), 2246822519);
    const sy = y + 6 + (((s >>> 0) % 1000) / 1000) * (h - 12);
    const bright = (i % 7 === 0) ? 1.5 : (i % 3 === 0) ? 1.0 : 0.65;
    const tint: Color = i % 5 === 0 ? hex('#F7D9A8') : i % 4 === 0 ? hex('#B9D7FA') : hex('#FFFFFF');
    c.fillCircle(sx, sy, bright, tint, i % 2 === 0 ? 0.9 : 0.55);
  }

  // Prominent galaxies and diffraction-spike stars
  const drawSpikeStar = (sx: number, sy: number, r: number, col: Color): void => {
    c.fillCircle(sx, sy, r * 2.2, col, 0.22);
    c.drawLine(sx - r * 5, sy, sx + r * 5, sy, 0.85, col, 0.85);
    c.drawLine(sx, sy - r * 5, sx, sy + r * 5, 0.85, col, 0.85);
    c.fillCircle(sx, sy, r, hex('#FFFFFF'), 0.95);
  };
  drawSpikeStar(x + w * 0.22, y + h * 0.30, 2.2, hex('#F8E0B4'));
  drawSpikeStar(x + w * 0.72, y + h * 0.24, 1.9, hex('#CBE4FF'));
  drawSpikeStar(x + w * 0.55, y + h * 0.68, 1.8, hex('#FFE4B8'));

  // Spiral galaxy focal motif
  const gx = x + w * 0.42;
  const gy = y + h * 0.46;
  c.fillEllipse(gx, gy, 24, 10, hex('#F3D39C'), 0.22, -0.32);
  c.fillEllipse(gx, gy, 14, 6, hex('#FAE5BD'), 0.45, -0.32);
  c.fillCircle(gx, gy, 3.2, hex('#FFFFFF'), 0.95);

  // Roman Wide-Field 100x comparison overlay (clean scientific infographic frame)
  const fx = x + 12;
  const fy = y + 12;
  const fw = w - 98;
  const fh = h - 24;
  c.strokeRect(fx, fy, fw, fh, 1.1, hex('#DCE8F8'), 0.8);
  c.fillRect(fx + 1, fy + 1, 152, 17, hex('#0B1324'), 0.78);
  c.drawText(f.sansBold, 'ROMAN 100x WIDE FIELD', fx + 7, fy + 13, 9.8, hex('#FFFFFF'), { tracking: 0.4 });
  // Tiny nested Hubble 1x comparison square inside Roman's panoramic frame
  const hx = fx + 14;
  const hy = fy + fh - 28;
  c.strokeRect(hx, hy, 18, 16, 1.1, C_GOLD, 0.95);
  c.fillRect(hx, hy, 18, 16, C_GOLD, 0.22);
  c.drawText(f.sansBold, 'HUBBLE 1x', hx + 23, hy + 12, 9.6, hex('#F3D48B'), { tracking: 0.35 });

  // Stylized Roman Space Telescope spacecraft silhouette on right side
  const tx = x + w - 46;
  const ty = y + h * 0.54;
  // Sunshield panel
  const shield: Point[] = [
    { x: tx - 22, y: ty - 34 },
    { x: tx + 16, y: ty - 42 },
    { x: tx + 24, y: ty + 32 },
    { x: tx - 14, y: ty + 40 },
  ];
  c.fillPolygon(shield, hex('#243B5C'));
  c.drawPolyline(shield, 1.2, hex('#C8D9EC'), 0.9, true);
  // Gold solar cell grid lines
  for (let i = -2; i <= 2; i++) {
    c.drawLine(tx - 16, ty + i * 13, tx + 18, ty + i * 13 - 6, 0.7, C_GOLD, 0.55);
  }
  // Optical telescope barrel & aperture ring
  const barrel: Point[] = [
    { x: tx - 28, y: ty - 14 },
    { x: tx - 4, y: ty - 19 },
    { x: tx + 2, y: ty + 15 },
    { x: tx - 22, y: ty + 20 },
  ];
  c.fillPolygon(barrel, hex('#D9E1EC'));
  c.drawPolyline(barrel, 1.0, C_INK, 0.8, true);
  c.fillEllipse(tx - 25, ty + 3, 5.5, 16, hex('#101B2E'), 0.95, -0.18);
  c.strokeCircle(tx - 25, ty + 3, 4.0, 0.9, C_GOLD, 0.85);

  c.popClip();
  drawPlateFrame(c, x, y, w, h);
}

/** Plate 3: Global Economy — Brent Crude Oil & Fed Rate Decision Sparkline Chart. */
function drawMarketsOilChart(c: Canvas, f: FontPack, x: number, y: number, w: number, h: number): void {
  c.pushClip(x, y, w, h);
  c.fillRect(x, y, w, h, C_PANEL);

  // Header strip inside chart plate
  c.fillRect(x, y, w, 24, C_NAVY);
  c.drawText(f.sansBold, 'BRENT CRUDE', x + 7, y + 16, 10.0, C_PAPER, { tracking: 0.4 });
  c.drawText(f.sansBold, '~$91', x + w - 7, y + 16, 11.0, hex('#F3D48B'), { align: 'right' });

  // Plot area grid with clean numeric price ticks
  const px0 = x + 28;
  const px1 = x + w - 8;
  const py0 = y + 36;
  const py1 = y + h - 28;
  const ticks = ['$95', '$90', '$85'];
  for (let i = 0; i <= 2; i++) {
    const gy = py0 + ((py1 - py0) * i) / 2;
    c.drawHLine(px0, px1, gy, 0.7, C_RULE, 0.75);
    c.drawText(f.sansSemiBold, ticks[i], px0 - 3, gy + 3, 8.6, C_SLATE, { align: 'right' });
  }

  // Hormuz risk alert dashed line
  const riskY = py0 + 14;
  c.drawDashedLine(px0, riskY, px1, riskY, 1.1, C_CRIMSON, 4, 3, 0.85);
  c.drawText(f.sansBold, 'HORMUZ RISK', px1 - 1, riskY - 3, 8.5, C_CRIMSON, { align: 'right', tracking: 0.2 });

  // Price series (late Nov - Dec 7 trend hovering $88 -> $93 -> $91)
  const vals = [0.68, 0.62, 0.54, 0.38, 0.24, 0.32, 0.28, 0.34];
  const pts: Point[] = vals.map((v, idx) => ({
    x: px0 + (idx / (vals.length - 1)) * (px1 - px0),
    y: py0 + v * (py1 - py0),
  }));

  // Shaded neutral area under curve
  const areaPts: Point[] = [
    { x: px0, y: py1 },
    ...pts,
    { x: px1, y: py1 },
  ];
  c.fillPolygon(areaPts, C_NAVY, 0.14);
  c.drawPolyline(pts, 2.2, C_NAVY);

  // Latest Monday point dot
  const last = pts[pts.length - 1];
  c.fillCircle(last.x, last.y, 4.0, C_CRIMSON);
  c.strokeCircle(last.x, last.y, 6.2, 1.0, C_CRIMSON, 0.55);

  // Bottom strip: Fed Dec 8-9 callout matching plate footer band
  c.fillRect(x, y + h - 20, w, 20, C_INK, 0.88);
  c.drawText(f.sansBold, 'FED DEC 8-9 · +25bps?', x + w * 0.5, y + h - 6.5, 8.9, C_PAPER, { align: 'center', tracking: 0.2 });

  c.popClip();
  drawPlateFrame(c, x, y, w, h);
}

/** Plate 4: UN Human Rights Council — Palais des Nations Colonnade & Scales of Justice. */
function drawUnGeneva(c: Canvas, f: FontPack, x: number, y: number, w: number, h: number): void {
  c.pushClip(x, y, w, h);
  c.fillLinearGradientRect(x, y, w, h, hex('#DCE7F2'), hex('#F3EFE6'), false);

  // Engraving sky lines
  for (let i = 0; i < 6; i++) {
    c.drawHLine(x + 8, x + w - 8, y + 10 + i * 7, 0.6, C_NAVY, 0.12);
  }

  // Neoclassical Palais des Nations colonnade
  const baseY = y + h - 30;
  c.fillRect(x + 12, baseY, w - 24, 5, C_SLATE);
  c.fillRect(x + 8, baseY + 5, w - 16, 4, C_INK);

  // Pediment & entablature
  const roofY = y + 42;
  c.fillRect(x + 16, roofY, w - 32, 7, C_NAVY);
  c.fillPolygon([
    { x: x + 14, y: roofY },
    { x: x + w * 0.5, y: y + 20 },
    { x: x + w - 14, y: roofY },
  ], C_SLATE);
  c.fillPolygon([
    { x: x + 26, y: roofY - 2 },
    { x: x + w * 0.5, y: y + 26 },
    { x: x + w - 26, y: roofY - 2 },
  ], C_PAPER, 0.9);

  // Six fluted columns
  const cols = 6;
  const span = w - 48;
  for (let i = 0; i < cols; i++) {
    const cx = x + 24 + (span * i) / (cols - 1);
    c.fillRect(cx - 4, roofY + 7, 8, baseY - roofY - 7, C_PAPER);
    c.strokeRect(cx - 4, roofY + 7, 8, baseY - roofY - 7, 1.0, C_SLATE, 0.85);
    c.drawVLine(cx, roofY + 9, baseY - 2, 0.7, C_SLATE, 0.35);
    c.fillRect(cx - 5.5, roofY + 7, 11, 3, C_NAVY);
    c.fillRect(cx - 5.5, baseY - 3, 11, 3, C_NAVY);
  }

  // Scales of Justice emblem centered in crimson/gold badge
  const sx = x + w * 0.5;
  const sy = y + 72;
  c.fillCircle(sx, sy, 17, C_NAVY, 0.94);
  c.strokeCircle(sx, sy, 17, 1.2, C_PAPER, 0.9);
  c.drawVLine(sx, sy - 10, sy + 10, 1.5, hex('#F3D48B'));
  c.drawHLine(sx - 10, sx + 10, sy - 6, 1.4, hex('#F3D48B'));
  c.drawLine(sx - 9, sy - 6, sx - 12, sy + 2, 0.9, hex('#F3D48B'));
  c.drawLine(sx - 9, sy - 6, sx - 6, sy + 2, 0.9, hex('#F3D48B'));
  c.drawHLine(sx - 12.5, sx - 5.5, sy + 2.5, 1.5, hex('#F3D48B'));
  c.drawLine(sx + 9, sy - 6, sx + 6, sy + 2, 0.9, hex('#F3D48B'));
  c.drawLine(sx + 9, sy - 6, sx + 12, sy + 2, 0.9, hex('#F3D48B'));
  c.drawHLine(sx + 5.5, sx + 12.5, sy + 2.5, 1.5, hex('#F3D48B'));

  c.fillRect(x, y + h - 20, w, 20, C_NAVY, 0.92);
  c.drawText(f.sansBold, 'GENEVA · 40TH SESSION', x + w * 0.5, y + h - 6.5, 8.9, C_PAPER, { align: 'center', tracking: 0.25 });

  c.popClip();
  drawPlateFrame(c, x, y, w, h);
}

/** Plate 5: Reko Diq Balochistan Copper-Gold Mine & Security Suspension. */
function drawRekoDiqMine(c: Canvas, f: FontPack, x: number, y: number, w: number, h: number): void {
  c.pushClip(x, y, w, h);
  c.fillLinearGradientRect(x, y, w, h, hex('#EFE6D5'), hex('#DFCDB3'), false);

  // Distant arid Chagai / Balochistan mountain ridge
  const mtnBack = scalePts([
    [0.0, 0.56], [0.18, 0.36], [0.36, 0.48], [0.58, 0.28], [0.78, 0.44], [1.0, 0.34], [1.0, 1.0], [0.0, 1.0],
  ], x, y, w, h);
  c.fillPolygon(mtnBack, hex('#CBB99B'));

  const mtnMid = scalePts([
    [0.0, 0.66], [0.24, 0.50], [0.46, 0.58], [0.70, 0.45], [1.0, 0.58], [1.0, 1.0], [0.0, 1.0],
  ], x, y, w, h);
  c.fillPolygon(mtnMid, hex('#A69274'));

  // Terraced open-pit copper mine benches
  for (let i = 0; i < 4; i++) {
    const ty = y + h * (0.64 + i * 0.08);
    c.drawLine(x + 8, ty, x + w - 8, ty + 4, 1.1, C_INK, 0.35 + i * 0.1);
  }

  // Steel mine headframe / derrick silhouette
  const dx = x + w * 0.52;
  const dy = y + h * 0.66;
  c.drawLine(dx - 16, dy, dx - 5, dy - 42, 2.2, C_INK);
  c.drawLine(dx + 16, dy, dx + 5, dy - 42, 2.2, C_INK);
  c.drawLine(dx - 11, dy - 18, dx + 11, dy - 18, 1.6, C_INK);
  c.drawLine(dx - 8, dy - 30, dx + 8, dy - 30, 1.4, C_INK);
  c.drawLine(dx - 14, dy - 4, dx + 10, dy - 18, 1.2, C_INK);
  c.drawLine(dx + 14, dy - 4, dx - 10, dy - 18, 1.2, C_INK);
  c.strokeCircle(dx, dy - 45, 7, 2.0, C_INK);
  c.drawLine(dx + 6, dy - 45, dx + 26, dy, 1.3, C_INK);
  // Site industrial building silhouette
  c.fillRect(x + 14, dy - 12, 28, 14, C_SLATE);
  c.fillRect(x + 18, dy - 18, 8, 6, C_SLATE);

  // Crimson editorial status ribbon at top
  c.fillRect(x, y, w, 22, C_CRIMSON);
  c.drawText(f.sansBold, 'SITE SUSPENDED', x + w * 0.5, y + 14.5, 9.8, C_PAPER, { align: 'center', tracking: 0.45 });

  // Bottom caption bar
  c.fillRect(x, y + h - 20, w, 20, C_INK, 0.85);
  c.drawText(f.sansBold, 'REKO DIQ · BALOCHISTAN', x + w * 0.5, y + h - 6.5, 8.8, C_PAPER, { align: 'center', tracking: 0.3 });

  c.popClip();
  drawPlateFrame(c, x, y, w, h);
}

/** Plate 6: Africa Regional Map — DR Congo (Uvira Ebola Crisis) & The Gambia Election. */
function drawAfricaMap(c: Canvas, f: FontPack, x: number, y: number, w: number, h: number): void {
  c.pushClip(x, y, w, h);
  c.fillLinearGradientRect(x, y, w, h, C_SEA, C_SEA_DEEP, false);

  // Subtle lat/lon lines
  for (let i = 1; i < 4; i++) {
    c.drawVLine(x + (w * i) / 4, y, y + h, 0.7, C_SLATE, 0.14);
    c.drawHLine(x, x + w, y + (h * i) / 4, 0.7, C_SLATE, 0.14);
  }

  // Crisp recognizable African continent silhouette shifted slightly right for Atlantic labels
  const africa = scalePts([
    [0.32, 0.10], [0.52, 0.08], [0.68, 0.14], [0.76, 0.28], [0.88, 0.34],
    [0.82, 0.48], [0.76, 0.60], [0.70, 0.74], [0.60, 0.86], [0.51, 0.85],
    [0.47, 0.70], [0.44, 0.55], [0.39, 0.45], [0.26, 0.44], [0.19, 0.35],
    [0.20, 0.24],
  ], x, y, w, h);
  c.fillPolygon(africa, C_LAND);
  c.drawPolyline(africa, 1.2, C_SLATE, 0.65, true);

  // Madagascar
  const madagascar = scalePts([
    [0.82, 0.65], [0.87, 0.63], [0.85, 0.76], [0.80, 0.77],
  ], x, y, w, h);
  c.fillPolygon(madagascar, C_LAND_DARK);
  c.drawPolyline(madagascar, 0.9, C_SLATE, 0.55, true);

  // Highlight DR Congo region (central-east)
  const drcX = x + w * 0.61;
  const drcY = y + h * 0.52;
  c.fillCircle(drcX, drcY, 12.5, C_CRIMSON, 0.22);
  c.strokeCircle(drcX, drcY, 12.5, 1.2, C_CRIMSON, 0.9);
  c.fillCircle(drcX, drcY, 6.0, C_CRIMSON);
  c.fillRect(drcX - 3.5, drcY - 1.0, 7.0, 2.0, C_PAPER);
  c.fillRect(drcX - 1.0, drcY - 3.5, 2.0, 7.0, C_PAPER);

  // DR Congo callout in lower-left South Atlantic
  c.fillRect(x + 6, y + h - 42, 62, 17, C_PAPER, 0.95);
  c.strokeRect(x + 6, y + h - 42, 62, 17, 0.9, C_CRIMSON);
  c.drawLine(x + 68, y + h - 34, drcX - 10, drcY + 6, 1.0, C_CRIMSON);
  c.drawText(f.sansBold, 'DR CONGO', x + 37, y + h - 30, 9.0, C_CRIMSON, { align: 'center' });

  // Highlight The Gambia (West Coast)
  const gamX = x + w * 0.21;
  const gamY = y + h * 0.34;
  c.fillCircle(gamX, gamY, 6.5, C_NAVY, 0.22);
  c.strokeCircle(gamX, gamY, 6.5, 1.2, C_NAVY, 0.9);
  c.fillCircle(gamX, gamY, 2.8, C_NAVY);
  c.fillRect(x + 6, y + 6, 56, 17, C_NAVY, 0.94);
  c.drawLine(gamX, gamY - 6.5, x + 28, y + 23, 1.0, C_NAVY);
  c.drawText(f.sansBold, 'GAMBIA', x + 34, y + 18, 9.0, C_PAPER, { align: 'center', tracking: 0.3 });

  // Unified dark caption footer matching the other 3 World Desk plates
  c.fillRect(x, y + h - 20, w, 20, C_INK, 0.88);
  c.drawText(f.sansBold, 'UVIRA · BANJUL', x + w * 0.5, y + h - 6.5, 8.9, C_PAPER, { align: 'center', tracking: 0.3 });

  c.popClip();
  drawPlateFrame(c, x, y, w, h);
}

export function drawIllustration(
  c: Canvas,
  f: FontPack,
  kind: IllustrationKind,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  switch (kind) {
    case 'middle-east-map':
      drawMiddleEastMap(c, f, x, y, w, h);
      return;
    case 'roman-telescope':
      drawRomanTelescope(c, f, x, y, w, h);
      return;
    case 'markets-oil':
      drawMarketsOilChart(c, f, x, y, w, h);
      return;
    case 'un-geneva':
      drawUnGeneva(c, f, x, y, w, h);
      return;
    case 'reko-diq-mine':
      drawRekoDiqMine(c, f, x, y, w, h);
      return;
    case 'africa-map':
      drawAfricaMap(c, f, x, y, w, h);
      return;
  }
}
