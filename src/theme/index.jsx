import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useColorScheme } from "react-native";
import { getString, setString } from "../lib/kv";

export const THEME_PREFS = ["dark", "light", "contrast", "auto"];
const STORAGE_KEY = "bp-note:theme";

// Calm medical teal. Every text colour below is >= 4.5:1 on bg/panel/panel2,
// and `control` (input/toggle outlines) is >= 3:1 on panel.
export const PALETTES = {
  dark: {
    bg: "#0a1315",
    panel: "#111e22",
    panel2: "#182a2f",
    text: "#e4f0f1",
    muted: "#9bb2b7",
    accent: "#2dd4bf",
    accent2: "#34d399",
    danger: "#f87171",
    warn: "#fbbf24",
    border: "#263d43",
    control: "#5e7d84",
    series2: "#a5b4fc",
    onAccent: "#04201e",
    onDanger: "#2a0707",
    chipBg: "rgba(45, 212, 191, 0.14)",
    tint: { ok: "rgba(52, 211, 153, .14)", warn: "rgba(251, 191, 36, .14)", danger: "rgba(248, 113, 113, .16)", info: "rgba(45, 212, 191, .14)" },
    statusBar: "light",
  },
  light: {
    bg: "#f3f7f7",
    panel: "#ffffff",
    panel2: "#ebf2f3",
    text: "#102a30",
    muted: "#4b6168",
    accent: "#0e7490",
    accent2: "#047857",
    danger: "#b91c1c",
    warn: "#a14a06",
    border: "#cfdde0",
    control: "#6f888e",
    series2: "#4338ca",
    onAccent: "#ffffff",
    onDanger: "#ffffff",
    chipBg: "rgba(14, 116, 144, 0.10)",
    tint: { ok: "rgba(4, 120, 87, .10)", warn: "rgba(161, 74, 6, .10)", danger: "rgba(185, 28, 28, .10)", info: "rgba(14, 116, 144, .10)" },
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
    control: "#ffffff",
    series2: "#ff8cff",
    onAccent: "#000000",
    onDanger: "#000000",
    chipBg: "#000000",
    tint: { ok: "#000000", warn: "#000000", danger: "#000000", info: "#000000" },
    statusBar: "light",
  },
};

/** Category pill colors (BP / SpO₂ classes) per palette. */
export function categoryColors(colors, cls, contrast) {
  const base = {
    "cat-normal": { bg: colors.tint.ok, fg: colors.accent2 },
    "cat-elevated": { bg: colors.tint.warn, fg: colors.warn },
    "cat-stage1": { bg: colors.tint.warn, fg: colors.warn },
    "cat-stage2": { bg: colors.tint.danger, fg: colors.danger },
    "cat-crisis": { bg: colors.danger, fg: colors.onDanger },
    "cat-low": { bg: colors.tint.info, fg: colors.accent },
  };
  const c = base[cls] || base["cat-normal"];
  if (contrast) {
    if (cls === "cat-crisis") return { bg: colors.danger, fg: colors.onDanger, border: colors.danger };
    return { bg: "#000000", fg: c.fg, border: c.fg };
  }
  return { ...c, border: "transparent" };
}

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const system = useColorScheme();
  const [pref, setPrefState] = useState("auto");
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
