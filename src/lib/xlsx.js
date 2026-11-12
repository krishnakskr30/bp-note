// Excel (.xlsx) export via SheetJS. Library is dynamically imported.
import { computeSummary, filterByDays } from "./report.js";
import { METRIC_BY_ID, convertWeight, round } from "./metrics.js";

/**
 * Export a workbook with two sheets: Summary + Readings.
 * @param {object} args
 * @param {string} args.profileName
 * @param {Array}  args.readings
 * @param {number|null} args.days
 * @param {string} args.weightUnit
 */
export async function buildXlsx({ profileName, readings, days, weightUnit = "kg" }) {
  if (!readings || readings.length === 0) return null;

  const XLSX = await import("xlsx");

  const inRange = filterByDays(readings, days);
  const summary = computeSummary(inRange, weightUnit);

  const wb = XLSX.utils.book_new();

  // ---- Sheet 1: Summary ----
  const summaryAoa = [
    ["Health Report"],
    [],
    ["Profile",       profileName],
    ["Range",         days ? `Last ${days} days` : "All time"],
    ["Generated",     new Date().toLocaleString()],
    ["Total readings", inRange.length],
    [],
    ["Metric", "Value"],
    ["Avg BP",     summary.bp     ?? "—"],
    ["Avg Pulse",  summary.pulse  ?? "—"],
    ["Avg SpO2",   summary.spo2   ?? "—"],
    [`Avg Weight (${weightUnit})`, summary.weight ?? "—"],
    ["BP Range",   summary.range  ?? "—"],
  ];
  const ws1 = XLSX.utils.aoa_to_sheet(summaryAoa);
  ws1["!cols"] = [{ wch: 22 }, { wch: 40 }];
  // Merge title cell across two columns
  ws1["!merges"] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 1 } }];
  XLSX.utils.book_append_sheet(wb, ws1, "Summary");

  // ---- Sheet 2: Readings ----
  const headers = [
    "When",
    "Profile",
    "Systolic",
    "Diastolic",
    "Pulse",
    "SpO2 %",
    `Weight (${weightUnit})`,
    "Arm/Position",
    "BP Category",
    "SpO2 Category",
    "Tags",
    "Notes",
  ];

  const rows = inRange.map((r) => {
    const bp = r.metrics?.bp;
    const w = r.metrics?.weight;
    return [
      new Date(r.taken),
      profileName,
      bp?.systolic ?? null,
      bp?.diastolic ?? null,
      r.metrics?.pulse ?? null,
      r.metrics?.spo2 ?? null,
      w ? round(convertWeight(w.value, w.unit, weightUnit), 1) : null,
      r.arm || "",
      METRIC_BY_ID.bp.categorize(r)?.label ?? "",
      METRIC_BY_ID.spo2.categorize(r)?.label ?? "",
      (r.tags || []).join(", "),
      r.notes || "",
    ];
  });

  const ws2 = XLSX.utils.aoa_to_sheet([headers, ...rows], { cellDates: true });
  ws2["!cols"] = [
    { wch: 20 }, // when
    { wch: 16 }, // profile
    { wch: 9 },  // sys
    { wch: 9 },  // dia
    { wch: 8 },  // pulse
    { wch: 9 },  // spo2
    { wch: 12 }, // weight
    { wch: 14 }, // arm
    { wch: 14 }, // bp cat
    { wch: 14 }, // spo2 cat
    { wch: 26 }, // tags
    { wch: 40 }, // notes
  ];

  // Format When column as datetime (column A). Skip header row (row 1).
  const dateFmt = "yyyy-mm-dd hh:mm";
  for (let r = 2; r <= rows.length + 1; r++) {
    const addr = XLSX.utils.encode_cell({ r: r - 1, c: 0 });
    if (ws2[addr] && ws2[addr].t === "d") ws2[addr].z = dateFmt;
  }

  // Freeze header row
  ws2["!freeze"] = { xSplit: 0, ySplit: 1 };
  XLSX.utils.book_append_sheet(wb, ws2, "Readings");

  const stamp = new Date().toISOString().slice(0, 10);
  const safeName = profileName.replace(/[^a-z0-9-_]+/gi, "_").toLowerCase();
  const arrayBuffer = XLSX.write(wb, { type: "array", bookType: "xlsx" });
  const blob = new Blob([arrayBuffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  return {
    blob,
    filename: `health-report-${safeName}-${stamp}.xlsx`,
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  };
}

/** Download the workbook as a file. */
export async function exportXlsx(args) {
  const built = await buildXlsx(args);
  if (!built) { alert("Nothing to export yet."); return; }
  const url = URL.createObjectURL(built.blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = built.filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
