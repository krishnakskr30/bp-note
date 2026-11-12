// PDF export. jspdf + jspdf-autotable are dynamically imported so they
// don't inflate the initial bundle — they load on first click of "Export PDF".

import { computeSummary, filterByDays, readingRow, TABLE_HEADERS } from "./report.js";

/**
 * Export a PDF report.
 * @param {object} args
 * @param {string} args.profileName
 * @param {Array}  args.readings
 * @param {number|null} args.days
 * @param {string} args.weightUnit
 * @param {string|null} args.chartDataUrl
 * @param {string} args.chartMetricLabel
 */
/**
 * Build a PDF blob (no side-effect). Returns { blob, filename, mimeType } or null.
 */
export async function buildPdf({
  profileName,
  readings,
  days,
  weightUnit = "kg",
  chartDataUrl,
  chartMetricLabel = "Trend",
}) {
  if (!readings || readings.length === 0) return null;

  const [{ default: jsPDF }, autoTableMod] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const autoTable = autoTableMod.default;

  const inRange = filterByDays(readings, days);
  const summary = computeSummary(inRange, weightUnit);

  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 40;

  // Title
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.text("Health Report", margin, 50);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(90);
  doc.text(`Generated ${new Date().toLocaleString()}`, margin, 68);
  doc.text(
    `Profile: ${profileName} · Range: ${days ? `last ${days} days` : "all time"} · ${inRange.length} readings`,
    margin,
    84
  );
  doc.setTextColor(0);

  // Summary tiles
  const tiles = [
    { k: "Avg BP",    v: summary.bp    ?? "—" },
    { k: "Avg Pulse", v: summary.pulse ?? "—" },
    { k: "Avg SpO₂",  v: summary.spo2  ?? "—" },
    { k: "Avg Wt.",   v: summary.weight ?? "—" },
  ];
  const summaryY = 110;
  const summaryH = 60;
  doc.setDrawColor(220);
  doc.setFillColor(245, 246, 251);
  doc.roundedRect(margin, summaryY, pageWidth - margin * 2, summaryH, 8, 8, "FD");
  const cellW = (pageWidth - margin * 2) / tiles.length;
  tiles.forEach((t, i) => {
    const x = margin + i * cellW + 12;
    doc.setFontSize(9);
    doc.setTextColor(120);
    doc.text(t.k.toUpperCase(), x, summaryY + 22);
    doc.setFontSize(14);
    doc.setTextColor(20);
    doc.setFont("helvetica", "bold");
    doc.text(String(t.v), x, summaryY + 44);
    doc.setFont("helvetica", "normal");
  });

  let cursorY = summaryY + summaryH + 20;

  if (chartDataUrl) {
    try {
      const imgW = pageWidth - margin * 2;
      const imgH = 180;
      doc.setFontSize(12);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(20);
      doc.text(`Trend: ${chartMetricLabel}`, margin, cursorY);
      cursorY += 8;
      doc.addImage(chartDataUrl, "PNG", margin, cursorY, imgW, imgH);
      cursorY += imgH + 16;
    } catch (e) {
      // eslint-disable-next-line no-console
      console.warn("Failed to embed chart image", e);
    }
  }

  // Table
  const rows = [...inRange]
    .sort((a, b) => new Date(b.taken) - new Date(a.taken))
    .map((r) => {
      const row = readingRow(r, weightUnit);
      return [row.when, row.bp, row.pulse, row.spo2, row.weight, row.category, row.arm, row.notes];
    });

  autoTable(doc, {
    startY: cursorY,
    head: [TABLE_HEADERS],
    body: rows,
    styles: { fontSize: 9, cellPadding: 5 },
    headStyles: { fillColor: [79, 107, 255], textColor: 255 },
    alternateRowStyles: { fillColor: [246, 247, 251] },
    columnStyles: {
      1: { fontStyle: "bold", halign: "center" },
      2: { halign: "center" },
      3: { halign: "center" },
      4: { halign: "center" },
    },
    margin: { left: margin, right: margin },
  });

  const stamp = new Date().toISOString().slice(0, 10);
  const safeName = profileName.replace(/[^a-z0-9-_]+/gi, "_").toLowerCase();
  const blob = doc.output("blob");
  return {
    blob,
    filename: `health-report-${safeName}-${stamp}.pdf`,
    mimeType: "application/pdf",
  };
}

/** Download the PDF as a file. */
export async function exportPdf(args) {
  const built = await buildPdf(args);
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
