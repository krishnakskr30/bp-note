// Metric registry. Add new metrics here to grow the app.
//
// A reading looks like:
//   { id, taken, arm, notes, metrics: { bp?:{systolic,diastolic}, pulse?, spo2?, weight?:{value,unit} } }

import { categorizeBP } from "./categories.js";

/** @typedef {"bp"|"pulse"|"spo2"|"weight"} MetricId */

export const METRICS = [
  {
    id: "bp",
    label: "Blood Pressure",
    unit: "mmHg",
    color: "var(--accent)",
    /** returns null if not measured */
    getPoints(reading) {
      const bp = reading.metrics?.bp;
      if (!bp) return null;
      return [
        { series: "Systolic", value: bp.systolic },
        { series: "Diastolic", value: bp.diastolic },
      ];
    },
    /** short summary text for a reading */
    formatShort(reading) {
      const bp = reading.metrics?.bp;
      return bp ? `${bp.systolic}/${bp.diastolic}` : null;
    },
    categorize(reading) {
      const bp = reading.metrics?.bp;
      if (!bp) return null;
      return categorizeBP(bp.systolic, bp.diastolic);
    },
  },
  {
    id: "pulse",
    label: "Pulse",
    unit: "bpm",
    color: "var(--warn)",
    getPoints(reading) {
      const p = reading.metrics?.pulse;
      return p == null ? null : [{ series: "Pulse", value: p }];
    },
    formatShort(r) {
      return r.metrics?.pulse == null ? null : `${r.metrics.pulse} bpm`;
    },
    categorize() { return null; },
  },
  {
    id: "spo2",
    label: "SpO₂",
    unit: "%",
    color: "var(--accent-2)",
    getPoints(reading) {
      const v = reading.metrics?.spo2;
      return v == null ? null : [{ series: "SpO₂", value: v }];
    },
    formatShort(r) {
      return r.metrics?.spo2 == null ? null : `${r.metrics.spo2}%`;
    },
    categorize(reading) {
      const v = reading.metrics?.spo2;
      if (v == null) return null;
      if (v >= 95) return { label: "Normal", cls: "cat-normal" };
      if (v >= 90) return { label: "Mild low", cls: "cat-elevated" };
      return { label: "Severe low", cls: "cat-crisis" };
    },
  },
  {
    id: "weight",
    label: "Weight",
    unit: "kg",         // display unit (values converted at read-time)
    color: "var(--accent)",
    getPoints(reading, opts = { unit: "kg" }) {
      const w = reading.metrics?.weight;
      if (!w) return null;
      const value = convertWeight(w.value, w.unit, opts.unit);
      return [{ series: `Weight (${opts.unit})`, value }];
    },
    formatShort(r) {
      const w = r.metrics?.weight;
      return w ? `${round(w.value, 1)} ${w.unit}` : null;
    },
    categorize() { return null; },
  },
];

/** id → definition */
export const METRIC_BY_ID = Object.fromEntries(METRICS.map((m) => [m.id, m]));

export function hasMetric(reading, id) {
  const m = reading.metrics || {};
  if (id === "bp") return !!m.bp;
  if (id === "pulse") return m.pulse != null;
  if (id === "spo2") return m.spo2 != null;
  if (id === "weight") return !!m.weight;
  return false;
}

/** true if this reading has at least one metric filled in */
export function hasAnyMetric(reading) {
  return METRICS.some((m) => hasMetric(reading, m.id));
}

// ----- Weight helpers -----
export function convertWeight(value, fromUnit, toUnit) {
  if (fromUnit === toUnit) return value;
  if (fromUnit === "kg" && toUnit === "lb") return value * 2.2046226218;
  if (fromUnit === "lb" && toUnit === "kg") return value / 2.2046226218;
  return value;
}
export function round(n, digits = 0) {
  const f = Math.pow(10, digits);
  return Math.round(n * f) / f;
}
