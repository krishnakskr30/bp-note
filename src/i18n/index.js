import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { getString, setString } from "../lib/kv";

import en from "./locales/en.json";
import es from "./locales/es.json";
import fr from "./locales/fr.json";
import de from "./locales/de.json";
import hi from "./locales/hi.json";
import te from "./locales/te.json";

export const LANGUAGES = [
  { code: "en", label: "English",   native: "English"   },
  { code: "es", label: "Spanish",   native: "Español"   },
  { code: "fr", label: "French",    native: "Français"  },
  { code: "de", label: "German",    native: "Deutsch"   },
  { code: "hi", label: "Hindi",     native: "हिन्दी"      },
  { code: "te", label: "Telugu",    native: "తెలుగు"    },
];

const STORAGE_KEY = "bp-note:lang";

export function resolveLanguage(code) {
  const base = String(code || "en").toLowerCase().split("-")[0];
  return LANGUAGES.find((l) => l.code === base)?.code || "en";
}

// Same default everywhere ("en"); the saved choice is applied once storage loads.
i18n
  .use(initReactI18next)
  .init({
    lng: "en",
    fallbackLng: "en",
    interpolation: { escapeValue: false },
    resources: {
      en: { translation: en },
      es: { translation: es },
      fr: { translation: fr },
      de: { translation: de },
      hi: { translation: hi },
      te: { translation: te },
    },
  });

/** Apply the persisted language choice. Safe to call more than once. */
export async function loadSavedLanguage() {
  try {
    const saved = await getString(STORAGE_KEY);
    if (saved && LANGUAGES.find((l) => l.code === saved) && saved !== i18n.language) {
      await i18n.changeLanguage(saved);
    }
  } catch {}
  return i18n.language;
}

export function setLanguage(code) {
  if (!LANGUAGES.find((l) => l.code === code)) return;
  i18n.changeLanguage(code);
  setString(STORAGE_KEY, code).catch(() => {});
  if (typeof document !== "undefined") document.documentElement.lang = code;
}

export default i18n;
