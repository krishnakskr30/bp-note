import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useColorScheme } from "react-native";
import { getString, setString } from "../lib/kv";

export const THEME_PREFS = ["dark", "light", "contrast", "auto"];
const STORAGE_KEY = "bp-note:theme";

export const PALETTES = {
  dark: {
    bg: "#0f1220",
    panel: "#171a2b",
    panel2: "#1f2340",
    text: "#e8ecff",
    muted: "#9aa3c7",
    accent: "#7c8cff",
    accent2: "#6ee7b7",
    danger: "#ff6b81",
    warn: "#ffb86b",
    border: "#262a48",
    onAccent: "#ffffff",
    chipBg: "rgba(124, 140, 255, 0.15)",
    statusBar: "light",
  },
  light: {
    bg: "#f6f7fb",
    panel: "#ffffff",
    panel2: "#f0f2fa",
    text: "#1a1d33",
    muted: "#5b6489",
    accent: "#4f6bff",
    accent2: "#10b981",
    danger: "#e11d48",
    warn: "#d97706",
    border: "#e3e6f2",
    onAccent: "#ffffff",
    chipBg: "rgba(79, 107, 255, 0.12)",
    statusBar: "dark",
  },
  contrast: {
    bg: "#000000",
    panel: "#000000",
    panel2: "#000000",
    text: "#ffffff",
    muted: "#f2f2f2",
    accent: "#ffff00",
    accent2: "#00ffff",
    danger: "#ff4d4d",
    warn: "#ffd400",
    border: "#ffffff",
    onAccent: "#000000",
    chipBg: "#000000",
    statusBar: "light",
  },
};

/** Category pill colors (BP / SpO₂ classes) per palette. */
export function categoryColors(colors, cls, contrast) {
  const base = {
    "cat-normal": { bg: "rgba(16, 185, 129, .15)", fg: colors.accent2 },
    "cat-elevated": { bg: "rgba(217, 119, 6, .18)", fg: colors.warn },
    "cat-stage1": { bg: "rgba(217, 119, 6, .25)", fg: colors.warn },
    "cat-stage2": { bg: "rgba(225, 29, 72, .18)", fg: colors.danger },
    "cat-crisis": { bg: colors.danger, fg: "#ffffff" },
    "cat-low": { bg: "rgba(124, 140, 255, .18)", fg: colors.accent },
  };
  const c = base[cls] || base["cat-normal"];
  if (contrast) {
    if (cls === "cat-crisis") return { bg: colors.danger, fg: "#000000", border: colors.danger };
    return { bg: "#000000", fg: c.fg, border: c.fg };
  }
  return { ...c, border: "transparent" };
}

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const system = useColorScheme();
  const [pref, setPrefState] = useState("dark");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getString(STORAGE_KEY)
      .then((v) => {
        if (!cancelled && THEME_PREFS.includes(v)) setPrefState(v);
      })
      .catch(() => {})
      .finally(() => !cancelled && setLoaded(true));
    return () => { cancelled = true; };
  }, []);

  const setPref = useCallback((next) => {
    if (!THEME_PREFS.includes(next)) return;
    setPrefState(next);
    setString(STORAGE_KEY, next).catch(() => {});
  }, []);

  const resolved = pref === "auto" ? (system === "light" ? "light" : "dark") : pref;
  const value = useMemo(
    () => ({
      pref,
      setPref,
      resolved,
      colors: PALETTES[resolved],
      contrast: resolved === "contrast",
      borderWidth: resolved === "contrast" ? 2 : 1,
      loaded,
    }),
    [pref, setPref, resolved, loaded]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}
