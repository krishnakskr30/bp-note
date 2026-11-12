import i18n from "i18next";
import { initReactI18next } from "react-i18next";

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

function detectInitial() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && LANGUAGES.find((l) => l.code === saved)) return saved;
  } catch {}
  // Same default in every browser. OS language differs (en-US vs te-IN vs hi-IN)
  // and was making the first visit look like a different app.
  return "en";
}

i18n
  .use(initReactI18next)
  .init({
    lng: detectInitial(),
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

export function setLanguage(code) {
  if (!LANGUAGES.find((l) => l.code === code)) return;
  i18n.changeLanguage(code);
  try { localStorage.setItem(STORAGE_KEY, code); } catch {}
  if (typeof document !== "undefined") {
    document.documentElement.lang = code;
  }
}

// Keep <html lang> in sync on load.
if (typeof document !== "undefined") {
  document.documentElement.lang = i18n.language;
}

export default i18n;
