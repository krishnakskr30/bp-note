import { useTranslation } from "react-i18next";
import { useTheme } from "../theme";
import { Field, Select } from "../ui";

export default function ThemePicker() {
  const { t } = useTranslation();
  const { pref, setPref } = useTheme();
  return (
    <Field label={t("settings.theme")} inline>
      <Select
        value={pref}
        onChange={setPref}
        options={[
          { value: "dark", label: t("settings.themeDark") },
          { value: "light", label: t("settings.themeLight") },
          { value: "contrast", label: t("settings.themeContrast") },
          { value: "auto", label: t("settings.themeAuto") },
        ]}
        accessibilityLabel={t("settings.theme")}
      />
    </Field>
  );
}
