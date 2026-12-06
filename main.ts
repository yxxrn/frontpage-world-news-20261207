import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Canvas, hex } from './src/canvas.ts';
import { TrueTypeFont } from './src/ttf.ts';
import { encodeRgbPng } from './src/png.ts';
import { drawIllustration } from './src/illustrations.ts';
import type { FontPack } from './src/illustrations.ts';
import { MONDAY_7_DEC_2026_EDITION } from './src/edition.ts';
import type { Story } from './src/edition.ts';

const PAGE_W = 1024;
const PAGE_H = 1024;
const MARGIN_X = 22;
const CONTENT_W = PAGE_W - MARGIN_X * 2; // 980px

const COL_PAPER = hex('#FAF8F3');
const COL_TINT = hex('#F0ECE2');
const COL_INK = hex('#141517');
const COL_BODY = hex('#202328');
const COL_MUTED = hex('#494E57');
const COL_CRIMSON = hex('#9E1B1E');
const COL_NAVY = hex('#1B365D');
const COL_RULE = hex('#C4BCB0');

function loadFonts(): FontPack {
  const fontUrl = (name: string): URL => new URL(`./fonts/${name}`, import.meta.url);
  return {
    displayBold: new TrueTypeFont(fontUrl('PlayfairDisplay-800.ttf')),
    headlineBold: new TrueTypeFont(fontUrl('PlayfairDisplay-700.ttf')),
    serifRegular: new TrueTypeFont(fontUrl('PTSerif-Regular.ttf')),
    serifItalic: new TrueTypeFont(fontUrl('PTSerif-Italic.ttf')),
    sansBold: new TrueTypeFont(fontUrl('IBMPlexSans-700.ttf')),
    sansSemiBold: new TrueTypeFont(fontUrl('IBMPlexSans-600.ttf')),
    sansRegular: new TrueTypeFont(fontUrl('IBMPlexSans-400.ttf')),
  };
}

function renderMasthead(c: Canvas, f: FontPack): number {
  const ed = MONDAY_7_DEC_2026_EDITION;
  const x0 = MARGIN_X;
  const x1 = PAGE_W - MARGIN_X;

  // Top utility dateline bar
  c.fillRect(x0, 14, CONTENT_W, 22, COL_INK);
  c.drawText(f.sansBold, ed.volume, x0 + 9, 29, 11.5, COL_PAPER, { tracking: 0.6 });
  c.drawText(f.sansBold, ed.editionDate, PAGE_W * 0.5, 29, 12.2, hex('#F3D9A4'), { align: 'center', tracking: 0.9 });
  c.drawText(f.sansSemiBold, ed.editionTag, x1 - 9, 29, 11.0, COL_PAPER, { align: 'right', tracking: 0.4 });

  // Left & Right broadsheet ear-boxes flanking the masthead nameplate
  const earY = 42;
  const earW = 152;
  const earH = 48;
  c.fillRect(x0, earY, earW, earH, COL_TINT);
  c.strokeRect(x0, earY, earW, earH, 1, COL_INK, 0.8);
  c.drawText(f.sansBold, ed.leftEarTop, x0 + earW * 0.5, earY + 19, 11.2, COL_CRIMSON, { align: 'center', tracking: 0.5 });
  c.drawHLine(x0 + 14, x0 + earW - 14, earY + 25, 0.8, COL_RULE);
  c.drawText(f.sansBold, ed.leftEarBottom, x0 + earW * 0.5, earY + 40, 11.5, COL_INK, { align: 'center', tracking: 0.4 });

  const rEarX = x1 - earW;
  c.fillRect(rEarX, earY, earW, earH, COL_TINT);
  c.strokeRect(rEarX, earY, earW, earH, 1, COL_INK, 0.8);
  c.drawText(f.sansBold, ed.rightEarTop, rEarX + earW * 0.5, earY + 19, 11.2, COL_NAVY, { align: 'center', tracking: 0.5 });
  c.drawHLine(rEarX + 14, rEarX + earW - 14, earY + 25, 0.8, COL_RULE);
  c.drawText(f.sansBold, ed.rightEarBottom, rEarX + earW * 0.5, earY + 40, 11.5, COL_INK, { align: 'center', tracking: 0.4 });

  // Central Newspaper Nameplate
  c.drawText(f.displayBold, ed.paperName, PAGE_W * 0.5, 81, 46, COL_INK, { align: 'center', tracking: 1.4 });

  // Double broadsheet rule closing masthead
  const ruleY = 98;
  c.drawDoubleRule(x0, x1, ruleY, COL_INK, 2.6, 2.4, 1.0);
  return ruleY + 13;
}

function renderLeadStory(c: Canvas, f: FontPack, x: number, y: number, w: number, h: number): void {
  const ed = MONDAY_7_DEC_2026_EDITION;
  const s = ed.lead;

  // Lead Kicker Pill + Date tag
  c.fillRect(x, y, 6, 14, COL_CRIMSON);
  c.drawText(f.sansBold, s.kicker, x + 12, y + 11.5, 11.8, COL_CRIMSON, { tracking: 0.65 });
  c.drawText(f.sansBold, s.dateLabel.toUpperCase(), x + w, y + 11.5, 11.8, COL_INK, { align: 'right', tracking: 0.5 });

  // Bold commanding two-line Lead Headline
  const hl = c.drawWrappedText(
    f.displayBold,
    s.headline,
    x,
    y + 44,
    29.5,
    33.5,
    w,
    COL_INK,
    { maxLines: 2, tracking: -0.35 },
  );

  const subTop = hl.endY - 4;
  c.drawHLine(x, x + w, subTop, 0.9, COL_RULE);

  // Split Lead body: Left editorial cartographic map (334px) + Right copy & bullets (286px)
  const contentY = subTop + 10;
  const mapW = 332;
  const mapH = 204;
  drawIllustration(c, f, s.illustration, x, contentY, mapW, mapH);

  if (s.caption) {
    c.drawWrappedText(
      f.serifItalic,
      s.caption,
      x,
      contentY + mapH + 15,
      12.2,
      15,
      mapW,
      COL_MUTED,
      { maxLines: 2 },
    );
  }

  // Right sub-column copy
  const textX = x + mapW + 14;
  const textW = w - mapW - 14;
  const bodyRes = c.drawWrappedText(
    f.serifRegular,
    s.body,
    textX,
    contentY + 13,
    14.0,
    18.8,
    textW,
    COL_BODY,
    { maxLines: 10 },
  );

  // Clear attribution bar under lead body
  const srcY = Math.min(bodyRes.endY + 4, contentY + mapH + 18);
  c.fillRect(textX, srcY - 12, textW, 20, COL_TINT);
  c.drawVLine(textX + 1.5, srcY - 12, srcY + 8, 3, COL_CRIMSON);
  c.drawText(f.sansBold, `Source: ${s.source} · ${s.dateLabel}`, textX + 8, srcY + 2, 11.6, COL_INK, { tracking: 0.1 });

  // Bottom strip inside Lead zone: two clearly labelled background context bullets
  const boxH = 62;
  const boxY = y + h - boxH - 2;
  c.fillRect(x, boxY, w, boxH, COL_TINT);
  c.strokeRect(x, boxY, w, boxH, 0.9, COL_RULE);
  c.fillRect(x, boxY, 4, boxH, COL_NAVY);
  c.drawText(f.sansBold, 'BACKGROUND · KEY DEVELOPMENTS (6 DEC 2026)', x + 12, boxY + 15, 11.2, COL_NAVY, { tracking: 0.5 });

  let bY = boxY + 34;
  for (const bullet of ed.leadBullets) {
    c.fillCircle(x + 15, bY - 4, 2.3, COL_CRIMSON);
    const r = c.drawWrappedText(f.sansRegular, bullet, x + 23, bY, 11.7, 14.5, w - 32, COL_BODY, { maxLines: 1 });
    bY = r.endY + 3;
  }
}

function renderTopFeature(c: Canvas, f: FontPack, x: number, y: number, w: number, h: number): void {
  const s = MONDAY_7_DEC_2026_EDITION.feature;

  c.fillRect(x, y, 6, 14, COL_NAVY);
  c.drawText(f.sansBold, s.kicker, x + 12, y + 11.5, 11.6, COL_NAVY, { tracking: 0.55 });

  const hl = c.drawWrappedText(
    f.headlineBold,
    s.headline,
    x,
    y + 38,
    21.5,
    24.5,
    w,
    COL_INK,
    { maxLines: 2, tracking: -0.2 },
  );

  const imgY = hl.endY - 2;
  const imgH = 162;
  drawIllustration(c, f, s.illustration, x, imgY, w, imgH);

  let cursorY = imgY + imgH + 15;
  if (s.caption) {
    c.drawText(f.serifItalic, s.caption, x, cursorY, 12.0, COL_MUTED);
    cursorY += 15;
  }

  c.drawHLine(x, x + w, cursorY - 9, 0.8, COL_RULE);

  c.drawWrappedText(
    f.serifRegular,
    s.body,
    x,
    cursorY + 6,
    13.7,
    18.2,
    w,
    COL_BODY,
    { maxLines: 7 },
  );

  const attrY = y + h - 6;
  c.fillRect(x, attrY - 16, w, 20, COL_TINT);
  c.drawVLine(x + 1.5, attrY - 16, attrY + 4, 3, COL_NAVY);
  c.drawText(f.sansBold, `Source: ${s.source} · ${s.dateLabel}`, x + 8, attrY - 2, 11.6, COL_INK, { tracking: 0.1 });
}

function renderWorldCard(c: Canvas, f: FontPack, s: Story, x: number, y: number, w: number, h: number): void {
  // Kicker + Date row
  c.drawText(f.sansBold, s.kicker, x, y + 12, 11.5, COL_CRIMSON, { tracking: 0.45 });
  c.drawText(f.sansBold, s.dateLabel.toUpperCase(), x + w, y + 12, 11.3, COL_NAVY, { align: 'right', tracking: 0.4 });
  c.drawHLine(x, x + w, y + 17, 0.8, COL_RULE);

  // Left editorial plate illustration
  const illSize = 136;
  const illY = y + 25;
  drawIllustration(c, f, s.illustration, x, illY, illSize, illSize);

  // Right typography column
  const tx = x + illSize + 13;
  const tw = w - illSize - 13;

  const hl = c.drawWrappedText(
    f.headlineBold,
    s.headline,
    tx,
    illY + 16,
    17.8,
    20.6,
    tw,
    COL_INK,
    { maxLines: 2, tracking: -0.15 },
  );

  const bodyTop = hl.endY + 3;
  const maxBodyLines = hl.lineCount === 1 ? 5 : 4;
  c.drawWrappedText(
    f.serifRegular,
    s.body,
    tx,
    bodyTop,
    13.2,
    16.6,
    tw,
    COL_BODY,
    { maxLines: maxBodyLines },
  );

  // Crisp source & date footer pinned cleanly below body copy with breathing room
  const footY = illY + illSize - 1;
  c.fillRect(tx, footY - 14, tw, 18, COL_TINT);
  c.drawVLine(tx + 1.5, footY - 14, footY + 4, 2.5, COL_NAVY);
  c.drawText(f.sansBold, `Source: ${s.source} · ${s.dateLabel}`, tx + 7, footY - 1, 11.4, COL_INK, { tracking: 0.05 });
}

function renderBottomWire(c: Canvas, f: FontPack, y: number): void {
  const x0 = MARGIN_X;
  const x1 = PAGE_W - MARGIN_X;
  const h = PAGE_H - 14 - y;

  c.drawDoubleRule(x0, x1, y, COL_INK, 2.0, 2.0, 0.9);
  const boxY = y + 8;
  const boxH = h - 8;
  c.fillRect(x0, boxY, CONTENT_W, boxH, COL_TINT);
  c.strokeRect(x0, boxY, CONTENT_W, boxH, 0.9, COL_RULE);

  const halfW = (CONTENT_W - 24) / 2;
  const midX = x0 + CONTENT_W * 0.5;
  c.drawVLine(midX, boxY + 8, boxY + boxH - 8, 1, COL_RULE);

  const [leftBrief, rightBrief] = MONDAY_7_DEC_2026_EDITION.bottomWire;
  const drawBrief = (b: typeof leftBrief, bx: number, bw: number, accent: readonly [number, number, number]): void => {
    const label = `${b.region} (${b.dateTag}):`;
    c.drawText(f.sansBold, label, bx, boxY + 17, 11.4, accent, { tracking: 0.35 });
    c.drawText(f.sansSemiBold, `Source: ${b.source}`, bx + bw, boxY + 17, 11.2, COL_MUTED, { align: 'right' });
    c.drawWrappedText(f.serifRegular, b.text, bx, boxY + 34, 12.8, 15.6, bw, COL_BODY, { maxLines: 2 });
  };

  drawBrief(leftBrief, x0 + 12, halfW - 6, COL_NAVY);
  drawBrief(rightBrief, midX + 12, halfW - 6, COL_CRIMSON);
}

function renderFrontPage(): Uint8Array {
  const fonts = loadFonts();
  const canvas = new Canvas(PAGE_W, PAGE_H, COL_PAPER);
  canvas.applyLaidPaperTexture();

  // Subtle classic archival page border
  canvas.strokeRect(10, 10, PAGE_W - 20, PAGE_H - 20, 1, COL_RULE, 0.7);

  // Band 1: Masthead
  const aboveFoldY = renderMasthead(canvas, fonts);

  // Band 2: Above-the-Fold Asymmetric Editorial Split (632px Lead | 16px gutter | 332px Feature)
  const aboveFoldH = 404;
  const leadW = 632;
  const gutter = 16;
  const featX = MARGIN_X + leadW + gutter;
  const featW = CONTENT_W - leadW - gutter;

  renderLeadStory(canvas, fonts, MARGIN_X, aboveFoldY, leadW, aboveFoldH);
  canvas.drawVLine(MARGIN_X + leadW + gutter * 0.5, aboveFoldY, aboveFoldY + aboveFoldH, 1.1, COL_RULE);
  renderTopFeature(canvas, fonts, featX, aboveFoldY, featW, aboveFoldH);

  // Section Divider: World Desk
  const deskRuleY = aboveFoldY + aboveFoldH + 10;
  canvas.drawDoubleRule(MARGIN_X, PAGE_W - MARGIN_X, deskRuleY, COL_INK, 2.0, 2.0, 0.9);
  const deskHeadY = deskRuleY + 20;
  canvas.drawText(fonts.sansBold, 'WORLD DESK · REGIONAL REPORTS', MARGIN_X, deskHeadY, 12.0, COL_INK, { tracking: 0.9 });
  canvas.drawText(fonts.sansSemiBold, 'ALL HEADLINES SOURCED & DATED TO MONDAY 7 DECEMBER 2026', PAGE_W - MARGIN_X, deskHeadY, 11.2, COL_MUTED, { align: 'right', tracking: 0.4 });

  // Band 3: 2x2 Balanced World Desk Grid
  const gridTop = deskHeadY + 10;
  const colGutter = 20;
  const cardW = (CONTENT_W - colGutter) / 2; // 480px
  const rowGap = 14;
  const cardH = 172;
  const [s0, s1, s2, s3] = MONDAY_7_DEC_2026_EDITION.worldDesk;

  renderWorldCard(canvas, fonts, s0, MARGIN_X, gridTop, cardW, cardH);
  renderWorldCard(canvas, fonts, s1, MARGIN_X + cardW + colGutter, gridTop, cardW, cardH);

  const midRuleY = gridTop + cardH + rowGap * 0.5;
  canvas.drawHLine(MARGIN_X, PAGE_W - MARGIN_X, midRuleY, 1.0, COL_RULE);

  const row2Y = gridTop + cardH + rowGap;
  renderWorldCard(canvas, fonts, s2, MARGIN_X, row2Y, cardW, cardH);
  renderWorldCard(canvas, fonts, s3, MARGIN_X + cardW + colGutter, row2Y, cardW, cardH);

  // Vertical column separator across both World Desk rows
  canvas.drawVLine(MARGIN_X + cardW + colGutter * 0.5, gridTop, row2Y + cardH, 1.0, COL_RULE);

  // Band 4: Bottom World Wire & Background Briefs
  const wireY = row2Y + cardH + 12;
  renderBottomWire(canvas, fonts, wireY);

  return encodeRgbPng(PAGE_W, PAGE_H, canvas.rgb);
}

const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
mkdirSync(outDir, { recursive: true });
const outPath = join(outDir, 'entry.png');
const png = renderFrontPage();
writeFileSync(outPath, png);
try {
  chmodSync(outPath, 0o644);
} catch {
  // Windows filesystems may ignore POSIX chmod bits
}
