import { useTranslation } from "react-i18next";
import { LANGUAGES, resolveLanguage, setLanguage } from "./index.js";

export default function LanguagePicker() {
  const { t, i18n } = useTranslation();
  const current = resolveLanguage(i18n.resolvedLanguage || i18n.language);
  return (
    <div className="pref-row">
      <label htmlFor="lang">{t("settings.language")}</label>
      <select
        id="lang"
        value={current}
        onChange={(e) => setLanguage(e.target.value)}
        style={{ width: "auto" }}
      >
        {LANGUAGES.map((l) => (
          <option key={l.code} value={l.code}>
            {l.native} · {l.label}
          </option>
        ))}
      </select>
    </div>
  );
}
