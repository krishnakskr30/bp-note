// Reading form validation. Pure so it can be unit-tested and shared by every platform.
// Errors are i18n keys (+ params) so the UI can show them next to the field.

export const LIMITS = {
  systolic: [50, 260],
  diastolic: [30, 160],
  pulse: [30, 220],
  spo2: [50, 100],
  weight: { kg: [1, 400], lb: [2, 880] },
};

const isBlank = (v) => v == null || String(v).trim() === "";
const toInt = (v) => (/^\s*\d+\s*$/.test(String(v)) ? parseInt(v, 10) : NaN);
const toFloat = (v) => {
  const s = String(v).trim().replace(",", ".");
  return /^\d+(\.\d+)?$/.test(s) ? parseFloat(s) : NaN;
};

function checkRange(value, [min, max]) {
  if (!Number.isFinite(value)) return { key: "validation.number" };
  if (value < min || value > max) return { key: "validation.range", params: { min, max } };
  return null;
}

/**
 * form: { useBp, useSpo2, useWeight, systolic, diastolic, pulse, spo2, weight, weightUnit }
 * Returns { ok, errors: { field: { key, params } }, formError, metrics }.
 */
export function validateReading(form) {
  const errors = {};
  const metrics = {};

  if (form.useBp) {
    const hasSys = !isBlank(form.systolic);
    const hasDia = !isBlank(form.diastolic);
    if (hasSys || hasDia) {
      const s = toInt(form.systolic);
      const d = toInt(form.diastolic);
      if (!hasSys) errors.systolic = { key: "validation.required" };
      else { const e = checkRange(s, LIMITS.systolic); if (e) errors.systolic = e; }
      if (!hasDia) errors.diastolic = { key: "validation.required" };
      else { const e = checkRange(d, LIMITS.diastolic); if (e) errors.diastolic = e; }
      if (!errors.systolic && !errors.diastolic) {
        if (s <= d) errors.diastolic = { key: "validation.sysAboveDia" };
        else metrics.bp = { systolic: s, diastolic: d };
      }
    }
    if (!isBlank(form.pulse)) {
      const p = toInt(form.pulse);
      const e = checkRange(p, LIMITS.pulse);
      if (e) errors.pulse = e;
      else metrics.pulse = p;
    }
  }

  if (form.useSpo2 && !isBlank(form.spo2)) {
    const v = toInt(form.spo2);
    const e = checkRange(v, LIMITS.spo2);
    if (e) errors.spo2 = e;
    else metrics.spo2 = v;
  }

  if (form.useWeight && !isBlank(form.weight)) {
    const unit = form.weightUnit === "lb" ? "lb" : "kg";
    const v = toFloat(form.weight);
    const e = checkRange(v, LIMITS.weight[unit]);
    if (e) errors.weight = e;
    else metrics.weight = { value: v, unit };
  }

  const hasErrors = Object.keys(errors).length > 0;
  const formError = !hasErrors && Object.keys(metrics).length === 0 ? { key: "form.atLeastOne" } : null;
  return { ok: !hasErrors && !formError, errors, formError, metrics };
}
