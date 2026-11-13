// Conversions between Date objects and the strings used by HTML inputs /
// the stored formats ("YYYY-MM-DD" birth dates, "HH:MM" reminder times).

const pad = (n) => String(n).padStart(2, "0");

export function dateToLocalInput(d, mode = "datetime") {
  if (!(d instanceof Date) || Number.isNaN(d.getTime())) return "";
  const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  if (mode === "date") return date;
  if (mode === "time") return time;
  return `${date}T${time}`;
}

export function localInputToDate(str, mode = "datetime", base = new Date()) {
  if (!str) return null;
  if (mode === "time") {
    const [h, m] = str.split(":").map((x) => parseInt(x, 10));
    if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
    const d = new Date(base instanceof Date ? base : new Date());
    d.setHours(h, m, 0, 0);
    return d;
  }
  if (mode === "date") {
    const [y, mo, da] = str.split("-").map((x) => parseInt(x, 10));
    if (!Number.isFinite(y) || !Number.isFinite(mo) || !Number.isFinite(da)) return null;
    return new Date(y, mo - 1, da, 12, 0, 0, 0);
  }
  const d = new Date(str);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function timeStringFromDate(d) {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function dateFromTimeString(str) {
  return localInputToDate(str, "time", new Date()) || new Date();
}

export function isoDateFromDate(d) {
  return dateToLocalInput(d, "date");
}

export function dateFromIsoDate(str) {
  return localInputToDate(str, "date");
}

export function formatDateTime(d, mode = "datetime") {
  if (!(d instanceof Date) || Number.isNaN(d.getTime())) return "";
  if (mode === "date") return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "2-digit" });
  if (mode === "time") return d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  return d.toLocaleString(undefined, { year: "numeric", month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit" });
}
