// Excel (.xlsx) export via SheetJS. Returns bytes; nothing touches the DOM.
import { computeSummary, filterByDays } from "./report.js";
import { METRIC_BY_ID, convertWeight, round } from "./metrics.js";

export async function buildXlsx({ profileName, readings, days, weightUnit = "kg" }) {
  if (!readings || readings.length === 0) return null;

  const XLSX = await import("xlsx");

  const inRange = filterByDays(readings, days);
  const summary = computeSummary(inRange, weightUnit);

  const wb = XLSX.utils.book_new();

  const summaryAoa = [
    ["Health Report"],
    [],
    ["Profile",        profileName],
    ["Range",          days ? `Last ${days} days` : "All time"],
    ["Generated",      new Date().toLocaleString()],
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
  ws1["!merges"] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 1 } }];
  XLSX.utils.book_append_sheet(wb, ws1, "Summary");

  const headers = [
    "When", "Profile", "Systolic", "Diastolic", "Pulse", "SpO2 %", `Weight (${weightUnit})`,
    "Arm/Position", "BP Category", "SpO2 Category", "Tags", "Notes",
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
    { wch: 20 }, { wch: 16 }, { wch: 9 }, { wch: 9 }, { wch: 8 }, { wch: 9 },
    { wch: 12 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 26 }, { wch: 40 },
  ];
  const dateFmt = "yyyy-mm-dd hh:mm";
  for (let r = 2; r <= rows.length + 1; r++) {
    const addr = XLSX.utils.encode_cell({ r: r - 1, c: 0 });
    if (ws2[addr] && ws2[addr].t === "d") ws2[addr].z = dateFmt;
  }
  ws2["!freeze"] = { xSplit: 0, ySplit: 1 };
  XLSX.utils.book_append_sheet(wb, ws2, "Readings");

  const stamp = new Date().toISOString().slice(0, 10);
  const safeName = profileName.replace(/[^a-z0-9-_]+/gi, "_").toLowerCase();
  const out = XLSX.write(wb, { type: "array", bookType: "xlsx" });
  return {
    bytes: out instanceof Uint8Array ? out : new Uint8Array(out),
    filename: `health-report-${safeName}-${stamp}.xlsx`,
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  };
}
