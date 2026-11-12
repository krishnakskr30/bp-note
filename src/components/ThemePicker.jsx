import { useState } from "react";
import { useTranslation } from "react-i18next";
import { getThemePref, setTheme } from "../lib/theme.js";

export default function ThemePicker() {
  const { t } = useTranslation();
  const [pref, setPref] = useState(getThemePref);

  return (
    <div className="pref-row">
      <label htmlFor="theme">{t("settings.theme")}</label>
      <select
        id="theme"
        value={pref}
        onChange={(e) => {
          setTheme(e.target.value);
          setPref(e.target.value);
        }}
        style={{ width: "auto" }}
      >
        <option value="dark">{t("settings.themeDark")}</option>
        <option value="light">{t("settings.themeLight")}</option>
        <option value="contrast">{t("settings.themeContrast")}</option>
        <option value="auto">{t("settings.themeAuto")}</option>
      </select>
    </div>
  );
}
