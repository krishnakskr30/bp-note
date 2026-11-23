import { test } from "node:test";
import assert from "node:assert/strict";

import { categorizeBP } from "../src/lib/categories.js";
import { buildCsv, parseCsv, csvRowToReading, readingsToCsv } from "../src/lib/csv.js";
import { computeSummary, filterByDays, readingRow } from "../src/lib/report.js";
import { buildChartSeries, yTicks } from "../src/lib/chartData.js";
import { ageFromBirthDate } from "../src/lib/profile.js";
import { bytesToUtf8 } from "@noble/ciphers/utils.js";

const reading = (taken, sys, dia, extra = {}) => ({
  id: `${sys}-${dia}`,
  profileId: "p1",
  taken,
  arm: "Left",
  notes: 'Note with, comma and "quotes"',
  tags: ["Morning", "Before BP medicine"],
  metrics: { bp: { systolic: sys, diastolic: dia }, pulse: 70, spo2: 97, weight: { value: 70, unit: "kg" } },
  ...extra,
});

test("BP categories follow AHA thresholds", () => {
  assert.equal(categorizeBP(118, 76).label, "Normal");
  assert.equal(categorizeBP(125, 76).label, "Elevated");
  assert.equal(categorizeBP(135, 76).label, "Stage 1");
  assert.equal(categorizeBP(145, 76).label, "Stage 2");
  assert.equal(categorizeBP(185, 76).label, "Crisis");
  assert.equal(categorizeBP(85, 76).label, "Low");
});

test("CSV round-trips readings including quotes, commas and tags", () => {
  const rows = [reading("2026-01-02T08:00:00.000Z", 120, 80), reading("2026-01-03T08:00:00.000Z", 142, 91)];
  const csv = readingsToCsv(rows, { p1: "Mom" });
  const parsed = parseCsv(csv);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].profile_name, "Mom");
  const back = csvRowToReading(parsed[1]);
  assert.deepEqual(back.metrics.bp, { systolic: 142, diastolic: 91 });
  assert.equal(back.notes, 'Note with, comma and "quotes"');
  assert.deepEqual(back.tags, ["Morning", "Before BP medicine"]);
  assert.equal(back.metrics.weight.unit, "kg");
  assert.equal(parsed[1].bp_category, "Stage 2");
});

test("buildCsv returns UTF-8 bytes and a safe filename", () => {
  const out = buildCsv([reading("2026-01-02T08:00:00.000Z", 120, 80)], "Mom & Dad");
  assert.ok(out.bytes instanceof Uint8Array);
  assert.match(out.filename, /^bp-note-mom_dad-\d{4}-\d{2}-\d{2}\.csv$/);
  assert.ok(bytesToUtf8(out.bytes).startsWith("profile_name,taken_iso"));
});

test("summary + rows convert weight units", () => {
  const rows = [reading("2026-01-02T08:00:00.000Z", 120, 80), reading("2026-01-03T08:00:00.000Z", 130, 90)];
  const s = computeSummary(rows, "lb");
  assert.equal(s.bp, "125/85");
  assert.equal(s.weight, "154.3 lb");
  const r = readingRow(reading("2026-01-02T08:00:00.000Z", 118, 76), "kg");
  assert.equal(r.bp, "118/76");
  assert.match(r.category, /BP: Normal/);
  assert.equal(filterByDays(rows, 1).length, 0);
});

test("chart series are built per metric with sane axes", () => {
  const rows = [reading("2026-01-02T08:00:00.000Z", 120, 80), reading("2026-01-03T08:00:00.000Z", 130, 90)];
  const colors = { accent: "#111111", accent2: "#222222", warn: "#333333" };
  const bp = buildChartSeries({ readings: rows, days: null, metric: "bp", colors });
  assert.equal(bp.series.length, 2);
  assert.equal(bp.series[0].points.length, 2);
  assert.ok(bp.yMin <= 40 && bp.yMax >= 180);
  const w = buildChartSeries({ readings: rows, days: null, metric: "weight", weightUnit: "lb", colors });
  assert.ok(Math.abs(w.series[0].points[0].y - 154.3) < 0.1);
  const ticks = yTicks(40, 180, 5);
  assert.ok(ticks.ticks.length >= 4);
});

test("age is computed from birth date", () => {
  assert.equal(ageFromBirthDate("1990-06-15", new Date(2026, 5, 14)), 35);
  assert.equal(ageFromBirthDate("1990-06-15", new Date(2026, 5, 15)), 36);
  assert.equal(ageFromBirthDate("not-a-date"), null);
});

test("reading validation accepts good input and flags bad fields inline", async () => {
  const { validateReading } = await import("../src/lib/validation.js");
  const base = { useBp: true, useSpo2: false, useWeight: false, systolic: "", diastolic: "", pulse: "", spo2: "", weight: "", weightUnit: "kg" };

  const ok = validateReading({ ...base, systolic: "128", diastolic: "82", pulse: "70" });
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.metrics, { bp: { systolic: 128, diastolic: 82 }, pulse: 70 });

  assert.equal(validateReading(base).formError.key, "form.atLeastOne");
  assert.equal(validateReading({ ...base, systolic: "120" }).errors.diastolic.key, "validation.required");
  assert.equal(validateReading({ ...base, systolic: "400", diastolic: "80" }).errors.systolic.key, "validation.range");
  assert.equal(validateReading({ ...base, systolic: "80", diastolic: "120" }).errors.diastolic.key, "validation.sysAboveDia");
  assert.equal(validateReading({ ...base, systolic: "12a", diastolic: "80" }).errors.systolic.key, "validation.number");

  const w = validateReading({ ...base, useBp: false, useWeight: true, weight: "72,5" });
  assert.deepEqual(w.metrics, { weight: { value: 72.5, unit: "kg" } });
  assert.equal(validateReading({ ...base, useBp: false, useSpo2: true, spo2: "101" }).errors.spo2.params.max, 100);
});

test("CSV export neutralises spreadsheet formulas and import restores the text", () => {
  const r = reading("2026-01-02T08:00:00.000Z", 120, 80, { notes: '=HYPERLINK("http://x","y")', tags: ["+tag", "@home"], arm: "-left" });
  const csv = readingsToCsv([r], { p1: "=cmd" });
  const line = csv.split("\n")[1];
  assert.ok(line.startsWith("'=cmd,"), line);
  assert.ok(line.includes(`"'=HYPERLINK(""http://x"",""y"")"`), line);
  assert.ok(!/(^|,)[=+@-]/.test(line.replace(/"[^"]*"/g, "")), line);
  const back = csvRowToReading(parseCsv(csv)[0]);
  assert.equal(back.notes, '=HYPERLINK("http://x","y")');
  assert.deepEqual(back.tags, ["+tag", "@home"]);
  assert.equal(back.arm, "-left");
});
