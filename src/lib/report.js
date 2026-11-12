// Shared logic for building health reports (PDF / Word / Excel).
import { avg, avgFloat, fmtDT } from "./bp.js";
import { METRIC_BY_ID, convertWeight, round } from "./metrics.js";

/** Filter + sort ascending by taken. */
export function filterByDays(readings, days) {
  const cutoff = days ? Date.now() - days * 86400000 : null;
  return [...readings]
    .filter((r) => !cutoff || new Date(r.taken).getTime() >= cutoff)
    .sort((a, b) => new Date(a.taken) - new Date(b.taken));
}

/** Compute summary metrics for a set of readings. */
export function computeSummary(readings, weightUnit = "kg") {
  const sys = readings.map((r) => r.metrics?.bp?.systolic).filter(Number.isFinite);
  const dia = readings.map((r) => r.metrics?.bp?.diastolic).filter(Number.isFinite);
  const pulses = readings.map((r) => r.metrics?.pulse).filter(Number.isFinite);
  const spo2s = readings.map((r) => r.metrics?.spo2).filter(Number.isFinite);
  const weights = readings
    .map((r) => r.metrics?.weight)
    .filter(Boolean)
    .map((w) => convertWeight(w.value, w.unit, weightUnit));

  return {
    count: readings.length,
    bp:      sys.length && dia.length ? `${avg(sys)}/${avg(dia)}` : null,
    bpNums:  sys.length && dia.length ? { sys: avg(sys), dia: avg(dia) } : null,
    pulse:   pulses.length ? `${avg(pulses)} bpm` : null,
    spo2:    spo2s.length ? `${avg(spo2s)}%` : null,
    weight:  weights.length ? `${avgFloat(weights, 1)} ${weightUnit}` : null,
    range:   sys.length && dia.length
      ? `${Math.min(...sys)}/${Math.min(...dia)} — ${Math.max(...sys)}/${Math.max(...dia)}`
      : null,
  };
}

/** Format one reading for table display. Returns strings safe for any renderer. */
export function readingRow(reading, weightUnit = "kg") {
  const bpCat = METRIC_BY_ID.bp.categorize(reading)?.label ?? "";
  const spo2Cat = METRIC_BY_ID.spo2.categorize(reading)?.label ?? "";
  const cats = [bpCat && `BP: ${bpCat}`, spo2Cat && `SpO₂: ${spo2Cat}`].filter(Boolean).join(" · ");
  const bp = reading.metrics?.bp;
  const w = reading.metrics?.weight;
  const tagText = (reading.tags || []).join(", ");
  const notesText = [tagText && `[${tagText}]`, reading.notes].filter(Boolean).join(" ");

  return {
    when: fmtDT(reading.taken),
    bp: bp ? `${bp.systolic}/${bp.diastolic}` : "—",
    pulse: reading.metrics?.pulse ?? "—",
    spo2: reading.metrics?.spo2 != null ? `${reading.metrics.spo2}%` : "—",
    weight: w ? `${round(convertWeight(w.value, w.unit, weightUnit), 1)} ${weightUnit}` : "—",
    category: cats || "—",
    arm: reading.arm || "—",
    notes: notesText,
    tags: reading.tags || [],
  };
}

export const TABLE_HEADERS = [
  "When", "BP", "Pulse", "SpO₂", "Weight", "Category", "Arm/Pos.", "Notes & Tags",
];

/** Data-URL PNG → Uint8Array (for embedding into docx). */
export function dataUrlToUint8Array(dataUrl) {
  if (!dataUrl || typeof dataUrl !== "string") return null;
  const idx = dataUrl.indexOf(",");
  if (idx === -1) return null;
  const b64 = dataUrl.slice(idx + 1);
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}
