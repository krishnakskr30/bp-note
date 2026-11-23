// Shared trend-series builder used by the on-screen SVG chart and the PDF
// renderer, so both draw exactly the same data.

import { convertWeight } from "./metrics.js";

/**
 * @param {object} args
 * @param {Array} args.readings
 * @param {number|null} args.days
 * @param {"bp"|"pulse"|"spo2"|"weight"} args.metric
 * @param {"kg"|"lb"} args.weightUnit
 * @param {(key:string)=>string} args.t  translator
 * @param {{accent:string, accent2:string, warn:string}} args.colors
 */
export function buildChartSeries({ readings, days, metric = "bp", weightUnit = "kg", t = (k) => k, colors }) {
  const cutoff = days ? Date.now() - days * 86400000 : null;
  const inRange = [...readings]
    .filter((r) => !cutoff || new Date(r.taken).getTime() >= cutoff)
    .sort((a, b) => new Date(a.taken) - new Date(b.taken));

  const pt = (r, y) => ({ x: new Date(r.taken).getTime(), y, reading: r });

  let series = [];
  let suggestedMin = 0;
  let suggestedMax = 100;

  if (metric === "bp") {
    const withBp = inRange.filter((r) => r.metrics?.bp);
    series = [
      { id: "sys", label: t("metrics.systolic"), color: colors.accent, points: withBp.map((r) => pt(r, r.metrics.bp.systolic)) },
      { id: "dia", label: t("metrics.diastolic"), color: colors.series2 || colors.accent2, points: withBp.map((r) => pt(r, r.metrics.bp.diastolic)) },
    ];
    suggestedMin = 40; suggestedMax = 180;
  } else if (metric === "pulse") {
    series = [
      { id: "pulse", label: t("metrics.pulseBpm"), color: colors.warn,
        points: inRange.filter((r) => r.metrics?.pulse != null).map((r) => pt(r, r.metrics.pulse)) },
    ];
    suggestedMin = 40; suggestedMax = 140;
  } else if (metric === "spo2") {
    series = [
      { id: "spo2", label: `${t("metrics.spo2")} (%)`, color: colors.accent2,
        points: inRange.filter((r) => r.metrics?.spo2 != null).map((r) => pt(r, r.metrics.spo2)) },
    ];
    suggestedMin = 85; suggestedMax = 100;
  } else if (metric === "weight") {
    const pts = inRange
      .filter((r) => r.metrics?.weight)
      .map((r) => pt(r, convertWeight(r.metrics.weight.value, r.metrics.weight.unit, weightUnit)));
    series = [{ id: "weight", label: `${t("metrics.weight")} (${weightUnit})`, color: colors.accent, points: pts }];
    if (pts.length) {
      const vals = pts.map((p) => p.y);
      const lo = Math.min(...vals), hi = Math.max(...vals);
      const pad = Math.max(1, (hi - lo) * 0.15);
      suggestedMin = lo - pad;
      suggestedMax = hi + pad;
    } else {
      suggestedMin = 40; suggestedMax = 100;
    }
  }

  const all = series.flatMap((s) => s.points);
  const hasData = all.length > 0;
  let yMin = suggestedMin, yMax = suggestedMax;
  let xMin = cutoff ?? (hasData ? all[0].x : Date.now() - 86400000);
  let xMax = Date.now();
  if (hasData) {
    const ys = all.map((p) => p.y);
    yMin = Math.min(yMin, Math.floor(Math.min(...ys) - 2));
    yMax = Math.max(yMax, Math.ceil(Math.max(...ys) + 2));
    const xs = all.map((p) => p.x);
    xMin = Math.min(xMin, ...xs);
    xMax = Math.max(xMax, ...xs);
    if (xMax - xMin < 3600000) { xMin -= 1800000; xMax += 1800000; }
  }

  return { series, hasData, yMin, yMax, xMin, xMax, count: inRange.length };
}

/** Evenly spaced "nice" y ticks. */
export function yTicks(yMin, yMax, count = 5) {
  const span = yMax - yMin || 1;
  const rawStep = span / (count - 1);
  const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const norm = rawStep / mag;
  const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10) * mag;
  const start = Math.floor(yMin / step) * step;
  const out = [];
  for (let v = start; v <= yMax + step * 0.5; v += step) out.push(Number(v.toFixed(6)));
  return { ticks: out, min: out[0], max: out[out.length - 1] };
}

/** x ticks: a handful of timestamps across the range with short labels. */
export function xTicks(xMin, xMax, count = 4) {
  const span = xMax - xMin;
  const out = [];
  for (let i = 0; i < count; i++) {
    const x = xMin + (span * i) / (count - 1);
    out.push({ x, label: formatXTick(new Date(x), span) });
  }
  return out;
}

export function formatXTick(d, spanMs) {
  if (spanMs <= 2 * 86400000) {
    return d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  }
  if (spanMs <= 400 * 86400000) {
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }
  return d.toLocaleDateString(undefined, { month: "short", year: "2-digit" });
}
