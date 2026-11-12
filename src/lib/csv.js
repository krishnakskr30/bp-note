import { METRIC_BY_ID } from "./metrics.js";
import { dedupeTags } from "./tags.js";

/** CSV columns. `profile_name` is optional on import (row goes into active profile). */
export const CSV_COLUMNS = [
  "profile_name",
  "taken_iso",
  "systolic",
  "diastolic",
  "pulse",
  "spo2",
  "weight",
  "weight_unit",
  "arm_position",
  "bp_category",
  "spo2_category",
  "tags",     // pipe-separated
  "notes",
];

export const CSV_HEADER = CSV_COLUMNS.join(",");

function esc(v) {
  if (v == null) return "";
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Serialize one reading into a CSV row string (no newline). */
export function readingToCsvRow(reading, profileName = "") {
  const bp = reading.metrics?.bp;
  const weight = reading.metrics?.weight;
  const bpCat = METRIC_BY_ID.bp.categorize(reading)?.label ?? "";
  const spo2Cat = METRIC_BY_ID.spo2.categorize(reading)?.label ?? "";
  return [
    profileName,
    reading.taken,
    bp?.systolic ?? "",
    bp?.diastolic ?? "",
    reading.metrics?.pulse ?? "",
    reading.metrics?.spo2 ?? "",
    weight?.value ?? "",
    weight?.unit ?? "",
    reading.arm ?? "",
    bpCat,
    spo2Cat,
    (reading.tags || []).join("|"),
    reading.notes ?? "",
  ].map(esc).join(",");
}

/** Build a full CSV string from readings. */
export function readingsToCsv(readings, profileNamesById = {}, { includeHeader = true } = {}) {
  const sorted = [...readings].sort((a, b) => new Date(a.taken) - new Date(b.taken));
  const lines = [];
  if (includeHeader) lines.push(CSV_HEADER);
  for (const r of sorted) {
    const name = profileNamesById[r.profileId] || "";
    lines.push(readingToCsvRow(r, name));
  }
  return lines.join("\n");
}

/** Build a CSV blob for the given readings (no download side-effect). */
export function buildCsv(readings, profileName = "") {
  const namesById = {};
  for (const r of readings) if (r.profileId) namesById[r.profileId] = profileName;
  const csv = readingsToCsv(readings, namesById, { includeHeader: true });
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const stamp = new Date().toISOString().slice(0, 10);
  const safe = (profileName || "profile").replace(/[^a-z0-9-_]+/gi, "_").toLowerCase();
  return {
    blob,
    filename: `bp-note-${safe}-${stamp}.csv`,
    mimeType: "text/csv",
  };
}

/** User-facing single-profile CSV download (used by "Export CSV" button). */
export function exportCsv(readings, profileName = "") {
  const { blob, filename } = buildCsv(readings, profileName);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** Parse CSV text into row objects keyed by lower-cased headers. */
export function parseCsv(text) {
  const rows = [];
  let i = 0, field = "", row = [], inQuotes = false;
  while (i < text.length) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i += 2; continue; }
      if (c === '"') { inQuotes = false; i++; continue; }
      field += c; i++;
    } else {
      if (c === '"') { inQuotes = true; i++; continue; }
      if (c === ",") { row.push(field); field = ""; i++; continue; }
      if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(field); rows.push(row); row = []; field = ""; i++; continue;
      }
      field += c; i++;
    }
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  if (!rows.length) return [];
  const header = rows.shift().map((h) => h.trim().toLowerCase());
  return rows
    .filter((r) => r.length && r.some((v) => v !== ""))
    .map((r) => Object.fromEntries(header.map((h, idx) => [h, (r[idx] ?? "").trim()])));
}

/** Convert a parsed row into a reading (no id, no profileId). Null if no metric. */
export function csvRowToReading(row) {
  const metrics = {};
  const sys = parseInt(row.systolic, 10);
  const dia = parseInt(row.diastolic, 10);
  if (Number.isFinite(sys) && Number.isFinite(dia)) {
    metrics.bp = { systolic: sys, diastolic: dia };
  }
  const pulse = row.pulse ? parseInt(row.pulse, 10) : NaN;
  if (Number.isFinite(pulse)) metrics.pulse = pulse;

  const spo2 = row.spo2 ? parseInt(row.spo2, 10) : NaN;
  if (Number.isFinite(spo2)) metrics.spo2 = spo2;

  const wv = row.weight ? parseFloat(row.weight) : NaN;
  if (Number.isFinite(wv)) {
    metrics.weight = { value: wv, unit: (row.weight_unit || "kg").toLowerCase() === "lb" ? "lb" : "kg" };
  }

  if (Object.keys(metrics).length === 0) return null;

  const takenRaw = row.taken_iso || row.taken || row.when || "";
  const taken = takenRaw ? new Date(takenRaw).toISOString() : new Date().toISOString();

  let tags = [];
  if (row.tags) tags = dedupeTags(row.tags.split(/[|,]/));

  return {
    taken,
    arm: row.arm_position || row.arm || "",
    notes: row.notes || "",
    tags,
    metrics,
  };
}
