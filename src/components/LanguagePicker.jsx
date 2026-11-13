import { useTranslation } from "react-i18next";
import { LANGUAGES, resolveLanguage, setLanguage } from "../i18n";
import { Field, Select } from "../ui";

export default function LanguagePicker() {
  const { t, i18n } = useTranslation();
  const current = resolveLanguage(i18n.resolvedLanguage || i18n.language);
  return (
    <Field label={t("settings.language")} inline>
      <Select
        value={current}
        onChange={setLanguage}
        options={LANGUAGES.map((l) => ({ value: l.code, label: `${l.native} · ${l.label}` }))}
        accessibilityLabel={t("settings.language")}
      />
    </Field>
  );
}
