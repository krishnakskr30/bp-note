// Word (.docx) export via `docx` library. Dynamically imported.
import {
  computeSummary,
  dataUrlToUint8Array,
  filterByDays,
  readingRow,
  TABLE_HEADERS,
} from "./report.js";

/**
 * Export a Word report.
 * @param {object} args
 * @param {string} args.profileName
 * @param {Array}  args.readings
 * @param {number|null} args.days
 * @param {string} args.weightUnit
 * @param {string|null} args.chartDataUrl
 * @param {string} args.chartMetricLabel
 */
export async function buildDocx({
  profileName,
  readings,
  days,
  weightUnit = "kg",
  chartDataUrl,
  chartMetricLabel = "Trend",
}) {
  if (!readings || readings.length === 0) return null;

  const docx = await import("docx");
  const {
    AlignmentType,
    BorderStyle,
    Document,
    HeadingLevel,
    ImageRun,
    Packer,
    Paragraph,
    Table,
    TableCell,
    TableRow,
    TextRun,
    WidthType,
    ShadingType,
  } = docx;

  const inRange = filterByDays(readings, days);
  const summary = computeSummary(inRange, weightUnit);

  const borderColor = "D5D8E2";
  const borders = {
    top:    { style: BorderStyle.SINGLE, size: 4, color: borderColor },
    bottom: { style: BorderStyle.SINGLE, size: 4, color: borderColor },
    left:   { style: BorderStyle.SINGLE, size: 4, color: borderColor },
    right:  { style: BorderStyle.SINGLE, size: 4, color: borderColor },
  };

  const headerShading = { type: ShadingType.CLEAR, color: "auto", fill: "4F6BFF" };
  const altShading    = { type: ShadingType.CLEAR, color: "auto", fill: "F6F7FB" };

  const p = (text, opts = {}) =>
    new Paragraph({
      spacing: { after: 100 },
      children: [new TextRun({ text: String(text ?? ""), ...opts })],
    });

  const headerCell = (text) =>
    new TableCell({
      shading: headerShading,
      borders,
      children: [
        new Paragraph({
          alignment: AlignmentType.LEFT,
          children: [new TextRun({ text, bold: true, color: "FFFFFF", size: 20 })],
        }),
      ],
    });

  const dataCell = (text, shade = null) =>
    new TableCell({
      shading: shade || undefined,
      borders,
      children: [
        new Paragraph({
          children: [new TextRun({ text: String(text ?? ""), size: 18 })],
        }),
      ],
    });

  // ---- Title ----
  const children = [
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 200 },
      children: [new TextRun({ text: "Health Report", bold: true })],
    }),
    p(`Profile: ${profileName}`),
    p(`Range: ${days ? `last ${days} days` : "all time"}`),
    p(`Generated: ${new Date().toLocaleString()}`),
    p(`Total readings: ${inRange.length}`),
  ];

  // ---- Summary table ----
  const summaryLabels = ["Avg BP", "Avg Pulse", "Avg SpO₂", `Avg Wt. (${weightUnit})`];
  const summaryValues = [
    summary.bp ?? "—",
    summary.pulse ?? "—",
    summary.spo2 ?? "—",
    summary.weight ?? "—",
  ];
  const summaryTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({ children: summaryLabels.map(headerCell) }),
      new TableRow({ children: summaryValues.map((v) => dataCell(v)) }),
    ],
  });

  children.push(
    new Paragraph({
      spacing: { before: 200, after: 100 },
      children: [new TextRun({ text: "Summary", bold: true, size: 24 })],
    }),
    summaryTable
  );

  // ---- Chart image ----
  if (chartDataUrl) {
    const bytes = dataUrlToUint8Array(chartDataUrl);
    if (bytes) {
      children.push(
        new Paragraph({
          spacing: { before: 300, after: 100 },
          children: [new TextRun({ text: `Trend: ${chartMetricLabel}`, bold: true, size: 24 })],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new ImageRun({
              data: bytes,
              transformation: { width: 560, height: 260 },
            }),
          ],
        })
      );
    }
  }

  // ---- Readings table ----
  const readingsRows = [...inRange]
    .sort((a, b) => new Date(b.taken) - new Date(a.taken))
    .map((r, idx) => {
      const row = readingRow(r, weightUnit);
      const cells = [row.when, row.bp, row.pulse, row.spo2, row.weight, row.category, row.arm, row.notes];
      const shade = idx % 2 === 1 ? altShading : null;
      return new TableRow({ children: cells.map((c) => dataCell(c, shade)) });
    });

  const readingsTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [new TableRow({ tableHeader: true, children: TABLE_HEADERS.map(headerCell) }), ...readingsRows],
  });

  children.push(
    new Paragraph({
      spacing: { before: 300, after: 100 },
      children: [new TextRun({ text: "Readings", bold: true, size: 24 })],
    }),
    readingsTable
  );

  const doc = new Document({
    creator: "BP Note",
    title: "Health Report",
    styles: {
      default: {
        document: {
          run: { font: "Calibri" },
        },
      },
    },
    sections: [{ children }],
  });

  const blob = await Packer.toBlob(doc);
  const stamp = new Date().toISOString().slice(0, 10);
  const safeName = profileName.replace(/[^a-z0-9-_]+/gi, "_").toLowerCase();
  return {
    blob,
    filename: `health-report-${safeName}-${stamp}.docx`,
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  };
}

export async function exportDocx(args) {
  const built = await buildDocx(args);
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
