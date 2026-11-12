export const STORAGE_KEY = "bp-note:theme";
const EVENT = "bp-note:theme";
const PREFS = ["dark", "light", "auto", "contrast"];
const THEME_COLOR = { dark: "#0f1220", light: "#f6f7fb", contrast: "#000000" };

export function getThemePref() {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (PREFS.includes(v)) return v;
  } catch {}
  return "dark";
}

function systemIsLight() {
  return typeof window !== "undefined"
    && window.matchMedia("(prefers-color-scheme: light)").matches;
}

export function resolveTheme(pref = getThemePref()) {
  if (pref === "light" || pref === "dark" || pref === "contrast") return pref;
  return systemIsLight() ? "light" : "dark";
}

export function applyTheme(pref = getThemePref()) {
  if (typeof document === "undefined") return;
  const resolved = resolveTheme(pref);
  const root = document.documentElement;
  root.dataset.theme = resolved;
  root.style.colorScheme = resolved === "light" ? "light" : "dark";
  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) themeColor.setAttribute("content", THEME_COLOR[resolved] || THEME_COLOR.dark);
  const colorScheme = document.querySelector('meta[name="color-scheme"]');
  if (colorScheme) {
    colorScheme.setAttribute("content", pref === "auto" ? "dark light" : (resolved === "light" ? "light" : "dark"));
  }
  window.dispatchEvent(new Event(EVENT));
}

export function setTheme(pref) {
  if (!PREFS.includes(pref)) return;
  try { localStorage.setItem(STORAGE_KEY, pref); } catch {}
  applyTheme(pref);
}

export function subscribeTheme(fn) {
  window.addEventListener(EVENT, fn);
  return () => window.removeEventListener(EVENT, fn);
}

let started = false;
export function initTheme() {
  applyTheme();
  if (started || typeof window === "undefined") return;
  started = true;
  const mq = window.matchMedia("(prefers-color-scheme: light)");
  const onChange = () => {
    if (getThemePref() === "auto") applyTheme("auto");
  };
  if (typeof mq.addEventListener === "function") mq.addEventListener("change", onChange);
  else if (typeof mq.addListener === "function") mq.addListener(onChange);
}
