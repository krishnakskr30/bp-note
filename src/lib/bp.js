// General utilities. BP-specific categorization now lives in ./categories.js.
export { categorizeBP as categorize } from "./categories.js";

export const PROFILE_COLORS = ["#4f6bff", "#10b981", "#f59e0b", "#ef4444", "#a855f7", "#06b6d4"];

export function uid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

export function nowLocalISO() {
  const d = new Date();
  d.setSeconds(0, 0);
  const tz = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tz).toISOString().slice(0, 16);
}

export function fmtDT(iso) {
  const d = new Date(iso);
  return d.toLocaleString(undefined, {
    year: "numeric", month: "short", day: "2-digit",
    hour: "2-digit", minute: "2-digit",
  });
}

export function avg(nums) {
  if (!nums.length) return null;
  return Math.round(nums.reduce((a, b) => a + b, 0) / nums.length);
}

export function avgFloat(nums, digits = 1) {
  if (!nums.length) return null;
  const f = Math.pow(10, digits);
  return Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * f) / f;
}
