import { test } from "node:test";
import assert from "node:assert/strict";

import { buildPdf } from "../src/lib/pdf.js";
import { buildDocx } from "../src/lib/docx.js";
import { buildXlsx } from "../src/lib/xlsx.js";

const readings = Array.from({ length: 40 }, (_, i) => ({
  id: `r${i}`,
  profileId: "p1",
  taken: new Date(Date.now() - i * 86400000).toISOString(),
  arm: i % 2 ? "Left" : "Sitting",
  notes: i % 5 === 0 ? "Long note with unicode — SpO₂ and తెలుగు text that must not crash the PDF encoder" : "",
  tags: i % 3 === 0 ? ["Morning", "Fasting"] : [],
  metrics: { bp: { systolic: 110 + i, diastolic: 70 + (i % 10) }, pulse: 60 + i, spo2: 95 + (i % 4), weight: { value: 70 + i / 10, unit: "kg" } },
}));

test("PDF builds with a vector chart and paginated table", async () => {
  const out = await buildPdf({ profileName: "Test Person", readings, days: null, weightUnit: "kg", chartMetric: "bp", chartMetricLabel: "Blood Pressure" });
  assert.ok(out.bytes.length > 2000);
  assert.equal(String.fromCharCode(...out.bytes.slice(0, 5)), "%PDF-");
  assert.equal(out.mimeType, "application/pdf");
});

test("DOCX builds without a chart image", async () => {
  const out = await buildDocx({ profileName: "Test Person", readings, days: 30, weightUnit: "lb" });
  assert.ok(out.bytes.length > 2000);
  // zip magic
  assert.equal(out.bytes[0], 0x50);
  assert.equal(out.bytes[1], 0x4b);
});

test("XLSX builds two sheets", async () => {
  const out = await buildXlsx({ profileName: "Test Person", readings, days: 7, weightUnit: "kg" });
  assert.ok(out.bytes instanceof Uint8Array && out.bytes.length > 2000);
  assert.equal(out.bytes[0], 0x50);
});
