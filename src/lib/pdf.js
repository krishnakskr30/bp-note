// PDF export with pdf-lib: pure JS, identical output on web, iOS and Android.
// The trend chart is drawn with vector primitives from the shared series
// builder, so no screenshot is needed.

import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { computeSummary, filterByDays, readingRow, TABLE_HEADERS } from "./report.js";
import { buildChartSeries, xTicks, yTicks } from "./chartData.js";

const PAGE = { w: 595.28, h: 841.89 };
const MARGIN = 40;

const C = {
  text: rgb(0.08, 0.08, 0.1),
  muted: rgb(0.42, 0.45, 0.55),
  line: rgb(0.86, 0.87, 0.9),
  head: rgb(14 / 255, 116 / 255, 144 / 255),
  headText: rgb(1, 1, 1),
  alt: rgb(243 / 255, 247 / 255, 247 / 255),
  tile: rgb(0.96, 0.965, 0.985),
  accent: rgb(14 / 255, 116 / 255, 144 / 255),
  accent2: rgb(4 / 255, 120 / 255, 87 / 255),
  warn: rgb(161 / 255, 74 / 255, 6 / 255),
};

/** Standard PDF fonts are WinAnsi only: map what we can, replace the rest. */
function safe(text) {
  return String(text ?? "")
    .replace(/₂/g, "2")
    .replace(/[‐-‒]/g, "-")
    .replace(/ /g, " ")
    .replace(/[^\x20-\x7E\xA1-\xFF–—‘’“”•…€]/g, "?");
}

function wrapText(font, size, text, maxWidth) {
  const words = safe(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = "";
  const width = (s) => font.widthOfTextAtSize(s, size);
  for (const w of words) {
    const candidate = cur ? `${cur} ${w}` : w;
    if (width(candidate) <= maxWidth) {
      cur = candidate;
    } else {
      if (cur) lines.push(cur);
      if (width(w) <= maxWidth) {
        cur = w;
      } else {
        // hard-break a very long token
        let piece = "";
        for (const ch of w) {
          if (width(piece + ch) > maxWidth) { lines.push(piece); piece = ch; } else piece += ch;
        }
        cur = piece;
      }
    }
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [""];
}

function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(hex || "");
  if (!m) return C.accent;
  return rgb(parseInt(m[1], 16) / 255, parseInt(m[2], 16) / 255, parseInt(m[3], 16) / 255);
}

function drawChart(page, fonts, box, chart) {
  const { x, y, w, h } = box; // y = bottom-left
  const padL = 36, padR = 10, padT = 10, padB = 24;
  const plotX = x + padL, plotY = y + padB, plotW = w - padL - padR, plotH = h - padT - padB;

  const { ticks, min, max } = yTicks(chart.yMin, chart.yMax, 5);
  const sy = (v) => plotY + ((v - min) / (max - min || 1)) * plotH;
  const sx = (t) => plotX + ((t - chart.xMin) / (chart.xMax - chart.xMin || 1)) * plotW;

  page.drawRectangle({ x, y, width: w, height: h, borderColor: C.line, borderWidth: 0.5, color: rgb(1, 1, 1) });
  for (const tv of ticks) {
    const yy = sy(tv);
    page.drawLine({ start: { x: plotX, y: yy }, end: { x: plotX + plotW, y: yy }, thickness: 0.5, color: C.line });
    page.drawText(String(tv), { x: x + 6, y: yy - 3, size: 7, font: fonts.regular, color: C.muted });
  }
  for (const tk of xTicks(chart.xMin, chart.xMax, 4)) {
    const xx = sx(tk.x);
    const label = safe(tk.label);
    const tw = fonts.regular.widthOfTextAtSize(label, 7);
    page.drawText(label, { x: Math.min(Math.max(xx - tw / 2, plotX), plotX + plotW - tw), y: y + 8, size: 7, font: fonts.regular, color: C.muted });
  }
  for (const s of chart.series) {
    const color = hexToRgb(s.color);
    for (let i = 1; i < s.points.length; i++) {
      const a = s.points[i - 1], b = s.points[i];
      page.drawLine({ start: { x: sx(a.x), y: sy(a.y) }, end: { x: sx(b.x), y: sy(b.y) }, thickness: 1.5, color });
    }
    for (const p of s.points) page.drawCircle({ x: sx(p.x), y: sy(p.y), size: 2, color });
  }
  // legend
  let lx = plotX;
  const ly = y + h - 9;
  for (const s of chart.series) {
    page.drawRectangle({ x: lx, y: ly - 1, width: 10, height: 4, color: hexToRgb(s.color) });
    const label = safe(s.label);
    page.drawText(label, { x: lx + 14, y: ly - 2, size: 7, font: fonts.regular, color: C.muted });
    lx += 14 + fonts.regular.widthOfTextAtSize(label, 7) + 14;
  }
}

/**
 * Build a PDF: { bytes, filename, mimeType } or null when there is nothing to export.
 * @param {object} args
 * @param {string} args.profileName
 * @param {Array}  args.readings
 * @param {number|null} args.days
 * @param {string} args.weightUnit
 * @param {"bp"|"pulse"|"spo2"|"weight"} [args.chartMetric]
 * @param {string} [args.chartMetricLabel]
 * @param {(key:string)=>string} [args.t]
 */
export async function buildPdf({
  profileName,
  readings,
  days,
  weightUnit = "kg",
  chartMetric = "bp",
  chartMetricLabel = "Trend",
  t = (k) => k,
}) {
  if (!readings || readings.length === 0) return null;

  const pdf = await PDFDocument.create();
  pdf.setTitle("Health Report");
  pdf.setCreator("BP Note");
  const fonts = {
    regular: await pdf.embedFont(StandardFonts.Helvetica),
    bold: await pdf.embedFont(StandardFonts.HelveticaBold),
  };

  const inRange = filterByDays(readings, days);
  const summary = computeSummary(inRange, weightUnit);

  let page = pdf.addPage([PAGE.w, PAGE.h]);
  let cursor = PAGE.h - 50; // top-down cursor (baseline y)
  const contentW = PAGE.w - MARGIN * 2;

  const text = (s, { x = MARGIN, size = 11, font = fonts.regular, color = C.text } = {}) => {
    page.drawText(safe(s), { x, y: cursor, size, font, color });
  };

  // ---- Title ----
  text("Health Report", { size: 20, font: fonts.bold });
  cursor -= 18;
  text(`Generated ${new Date().toLocaleString()}`, { size: 10, color: C.muted });
  cursor -= 16;
  text(`Profile: ${profileName}  ·  Range: ${days ? `last ${days} days` : "all time"}  ·  ${inRange.length} readings`, { size: 10, color: C.muted });
  cursor -= 26;

  // ---- Summary tiles ----
  const tiles = [
    { k: "AVG BP",    v: summary.bp    ?? "—" },
    { k: "AVG PULSE", v: summary.pulse ?? "—" },
    { k: "AVG SPO2",  v: summary.spo2  ?? "—" },
    { k: "AVG WT.",   v: summary.weight ?? "—" },
  ];
  const tileH = 56;
  page.drawRectangle({ x: MARGIN, y: cursor - tileH + 10, width: contentW, height: tileH, color: C.tile, borderColor: C.line, borderWidth: 0.5 });
  const cellW = contentW / tiles.length;
  tiles.forEach((tile, i) => {
    const x = MARGIN + i * cellW + 12;
    page.drawText(safe(tile.k), { x, y: cursor - 10, size: 8, font: fonts.regular, color: C.muted });
    page.drawText(safe(tile.v), { x, y: cursor - 32, size: 14, font: fonts.bold, color: C.text });
  });
  cursor -= tileH + 16;

  // ---- Chart ----
  const chart = buildChartSeries({
    readings, days, metric: chartMetric, weightUnit, t,
    colors: { accent: "#0e7490", accent2: "#047857", series2: "#4338ca", warn: "#a14a06" },
  });
  if (chart.hasData) {
    text(`Trend: ${chartMetricLabel}`, { size: 12, font: fonts.bold });
    cursor -= 8;
    const chartH = 170;
    drawChart(page, fonts, { x: MARGIN, y: cursor - chartH, w: contentW, h: chartH }, chart);
    cursor -= chartH + 20;
  }

  // ---- Table ----
  const colFractions = [0.17, 0.08, 0.07, 0.07, 0.09, 0.15, 0.1, 0.27];
  const colW = colFractions.map((f) => f * contentW);
  const fontSize = 8;
  const lineH = 10;
  const padX = 4, padY = 4;

  const drawHeader = () => {
    const hH = lineH + padY * 2;
    page.drawRectangle({ x: MARGIN, y: cursor - hH + 2, width: contentW, height: hH, color: C.head });
    let x = MARGIN;
    TABLE_HEADERS.forEach((h, i) => {
      page.drawText(safe(h), { x: x + padX, y: cursor - padY - 6, size: fontSize, font: fonts.bold, color: C.headText });
      x += colW[i];
    });
    cursor -= hH;
  };

  const newPage = () => {
    page = pdf.addPage([PAGE.w, PAGE.h]);
    cursor = PAGE.h - 40;
    drawHeader();
  };

  drawHeader();
  const rows = [...inRange].sort((a, b) => new Date(b.taken) - new Date(a.taken));
  rows.forEach((r, idx) => {
    const row = readingRow(r, weightUnit);
    const cells = [row.when, row.bp, row.pulse, row.spo2, row.weight, row.category, row.arm, row.notes];
    const wrapped = cells.map((c, i) => wrapText(fonts.regular, fontSize, c, colW[i] - padX * 2));
    const lines = Math.max(...wrapped.map((w) => w.length));
    const rowH = lines * lineH + padY * 2;
    if (cursor - rowH < MARGIN) newPage();
    if (idx % 2 === 1) {
      page.drawRectangle({ x: MARGIN, y: cursor - rowH + 2, width: contentW, height: rowH, color: C.alt });
    }
    let x = MARGIN;
    wrapped.forEach((ls, i) => {
      const font = i === 1 ? fonts.bold : fonts.regular;
      ls.forEach((ln, li) => {
        page.drawText(ln, { x: x + padX, y: cursor - padY - 6 - li * lineH, size: fontSize, font, color: C.text });
      });
      x += colW[i];
    });
    page.drawLine({ start: { x: MARGIN, y: cursor - rowH + 2 }, end: { x: MARGIN + contentW, y: cursor - rowH + 2 }, thickness: 0.5, color: C.line });
    cursor -= rowH;
  });

  const bytes = await pdf.save();
  const stamp = new Date().toISOString().slice(0, 10);
  const safeName = profileName.replace(/[^a-z0-9-_]+/gi, "_").toLowerCase();
  return {
    bytes,
    filename: `health-report-${safeName}-${stamp}.pdf`,
    mimeType: "application/pdf",
  };
}
