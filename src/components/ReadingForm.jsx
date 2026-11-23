import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useTranslation } from "react-i18next";
import { BP_CAT_KEY, SPO2_CAT_KEY, categorizeBP } from "../lib/categories.js";
import { categorizeSpo2 } from "../lib/metrics.js";
import { LIMITS, validateReading } from "../lib/validation.js";
import { useTheme } from "../theme";
import { Button, Card, CategoryBadge, Chip, DateTimeField, Field, FieldError, Input, Select, T, useResponsive } from "../ui";
import TagInput from "./TagInput";

const empty = (weightUnit = "kg") => ({
  useBp: true,
  useSpo2: false,
  useWeight: false,
  systolic: "",
  diastolic: "",
  pulse: "",
  spo2: "",
  weight: "",
  weightUnit,
  arm: "",
  notes: "",
  tags: [],
  taken: roundToMinute(new Date()),
});

function roundToMinute(d) {
  const x = new Date(d);
  x.setSeconds(0, 0);
  return x;
}

const POSITIONS = [
  { value: "Left", key: "form.positions.left" },
  { value: "Right", key: "form.positions.right" },
  { value: "Sitting", key: "form.positions.sitting" },
  { value: "Standing", key: "form.positions.standing" },
  { value: "Lying", key: "form.positions.lying" },
];

/** Card header with a checkbox-style toggle. */
function MetricToggle({ on, title, unit, onPress, expanded, disclosure = false }) {
  const { colors } = useTheme();
  const icon = disclosure ? (expanded ? "chevron-up" : "chevron-down") : on ? "checkbox" : "square-outline";
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={disclosure ? "button" : "checkbox"}
      accessibilityState={disclosure ? { expanded: !!expanded } : { checked: !!on }}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 52, paddingVertical: 10, paddingHorizontal: 12, opacity: pressed ? 0.7 : 1 })}
    >
      {!disclosure ? <Ionicons name={icon} size={26} color={on ? colors.accent : colors.control} accessibilityElementsHidden importantForAccessibility="no" /> : null}
      <Text style={{ color: colors.text, fontWeight: "700", fontSize: 17, flex: 1 }}>{title}</Text>
      {unit ? <Text style={{ color: colors.muted, fontSize: 14 }}>{unit}</Text> : null}
      {disclosure ? <Ionicons name={icon} size={22} color={colors.muted} accessibilityElementsHidden importantForAccessibility="no" /> : null}
    </Pressable>
  );
}

export default function ReadingForm({ onAdd, defaultWeightUnit = "kg", tagSuggestions = [] }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { twoColumns } = useResponsive();
  const [form, setForm] = useState(() => empty(defaultWeightUnit));
  const [showDetails, setShowDetails] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);

  // Editing a field clears its error so the message never lingers after a fix.
  const setField = (k, v) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => (e[k] ? { ...e, [k]: undefined } : e));
    setFormError(null);
  };
  const errText = (k) => (errors[k] ? t(errors[k].key, errors[k].params) : null);
  const toggle = (k) => () => setForm((f) => ({ ...f, [k]: !f[k] }));

  const bpCat = useMemo(() => {
    const s = parseInt(form.systolic, 10);
    const d = parseInt(form.diastolic, 10);
    if (!form.useBp || !Number.isFinite(s) || !Number.isFinite(d)) return null;
    // No live badge for impossible values; the inline error explains those instead.
    const [sMin, sMax] = LIMITS.systolic, [dMin, dMax] = LIMITS.diastolic;
    if (s < sMin || s > sMax || d < dMin || d > dMax || s <= d) return null;
    return categorizeBP(s, d);
  }, [form.useBp, form.systolic, form.diastolic]);

  const spo2Cat = useMemo(() => {
    const v = parseInt(form.spo2, 10);
    if (!form.useSpo2 || !Number.isFinite(v) || v < LIMITS.spo2[0] || v > LIMITS.spo2[1]) return null;
    return categorizeSpo2(v);
  }, [form.useSpo2, form.spo2]);

  const reset = () => {
    setForm(empty(form.weightUnit));
    setShowDetails(false);
    setErrors({});
    setFormError(null);
  };

  const [saving, setSaving] = useState(false);

  const handleSubmit = async () => {
    // On failure keep everything the person typed and point at the fields to fix.
    const v = validateReading(form);
    if (!v.ok) {
      setErrors(v.errors);
      setFormError(v.formError ? t(v.formError.key) : t("form.fixErrors"));
      return;
    }
    setSaving(true);
    try {
      const saved = await onAdd({
        arm: form.arm,
        notes: form.notes.trim(),
        tags: form.tags,
        taken: new Date(form.taken).toISOString(),
        metrics: v.metrics,
      });
      if (saved !== false) reset();
    } finally {
      setSaving(false);
    }
  };

  const bodyStyle = { paddingHorizontal: 12, paddingBottom: 12 };
  const caption = (txt, sub) => (
    <View style={{ alignItems: "center" }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <T variant="label" style={{ marginBottom: 0, textAlign: "center" }}>{txt}</T>
      {sub ? <T variant="hint" style={{ textAlign: "center" }}>{sub}</T> : null}
    </View>
  );

  return (
    <View style={{ gap: 12 }}>
      <Card>
        <Field label={t("form.when")}>
          <View style={{ flexDirection: "row", gap: 8, alignItems: "stretch" }}>
            <DateTimeField mode="datetime" value={form.taken} onChange={(d) => setField("taken", d)} style={{ flex: 1 }} accessibilityLabel={t("form.when")} />
            <Button variant="secondary" title={t("form.now")} onPress={() => setField("taken", roundToMinute(new Date()))} style={{ paddingHorizontal: 14 }} />
          </View>
        </Field>
      </Card>

      <Card padded={false} style={{ padding: 4 }}>
        <MetricToggle on={form.useBp} title={t("metrics.bp")} unit="mmHg" onPress={toggle("useBp")} />
        {form.useBp && (
          <View style={bodyStyle}>
            <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "center", gap: 8, paddingBottom: 10 }}>
              <View style={{ flex: 1, gap: 6 }}>
                {caption(t("metrics.systolic"), t("form.topNumber"))}
                <Input big keyboardType="number-pad" inputMode="numeric" placeholder="120" value={form.systolic} invalid={!!errors.systolic}
                  onChangeText={(v) => setField("systolic", v)} accessibilityLabel={`${t("metrics.systolic")}, ${t("form.topNumber")}`} maxLength={3} />
                <FieldError>{errText("systolic")}</FieldError>
              </View>
              <Text style={{ color: colors.muted, fontSize: 34, fontWeight: "600", lineHeight: 72, marginTop: 45 }} accessibilityElementsHidden importantForAccessibility="no">/</Text>
              <View style={{ flex: 1, gap: 6 }}>
                {caption(t("metrics.diastolic"), t("form.bottomNumber"))}
                <Input big keyboardType="number-pad" inputMode="numeric" placeholder="80" value={form.diastolic} invalid={!!errors.diastolic}
                  onChangeText={(v) => setField("diastolic", v)} accessibilityLabel={`${t("metrics.diastolic")}, ${t("form.bottomNumber")}`} maxLength={3} />
                <FieldError>{errText("diastolic")}</FieldError>
              </View>
            </View>
            {bpCat && (
              <View style={{ alignItems: "center", marginBottom: 12 }}>
                <CategoryBadge large cls={bpCat.cls} label={t(`form.cats.${BP_CAT_KEY[bpCat.label] || "Normal"}`)} />
              </View>
            )}
            <Field label={t("metrics.pulseBpm")} error={errText("pulse")} style={{ marginBottom: 16 }}>
              <Input keyboardType="number-pad" inputMode="numeric" placeholder="72" value={form.pulse} invalid={!!errors.pulse}
                onChangeText={(v) => setField("pulse", v)} maxLength={3} accessibilityLabel={t("metrics.pulseBpm")} style={{ maxWidth: 200 }} />
            </Field>
            <T variant="label">{t("form.context")}</T>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }} accessibilityRole="radiogroup" accessibilityLabel={t("form.armPosition")}>
              {POSITIONS.map(({ value, key }) => (
                <Chip key={value} label={t(key)} outline={form.arm !== value} active={form.arm === value} accessibilityRole="radio"
                  onPress={() => setField("arm", form.arm === value ? "" : value)} />
              ))}
            </View>
          </View>
        )}
      </Card>

      <Card padded={false} style={{ padding: 4 }}>
        <MetricToggle on={form.useSpo2} title={t("metrics.spo2")} unit="%" onPress={toggle("useSpo2")} />
        {form.useSpo2 && (
          <View style={bodyStyle}>
            <View style={{ alignItems: "center", gap: 6, paddingBottom: 8 }}>
              {caption(t("metrics.spo2Full"))}
              <Input big keyboardType="number-pad" inputMode="numeric" placeholder="98" value={form.spo2} invalid={!!errors.spo2}
                onChangeText={(v) => setField("spo2", v)} accessibilityLabel={t("metrics.spo2Full")} maxLength={3} style={{ width: 180 }} />
              <FieldError>{errText("spo2")}</FieldError>
            </View>
            {spo2Cat && (
              <View style={{ alignItems: "center" }}>
                <CategoryBadge large cls={spo2Cat.cls} label={t(`form.spo2Cats.${SPO2_CAT_KEY[spo2Cat.label] || "Normal"}`)} />
              </View>
            )}
          </View>
        )}
      </Card>

      <Card padded={false} style={{ padding: 4 }}>
        <MetricToggle on={form.useWeight} title={t("metrics.weight")} unit={form.weightUnit} onPress={toggle("useWeight")} />
        {form.useWeight && (
          <View style={[bodyStyle, { flexDirection: twoColumns ? "row" : "column", gap: 10 }]}>
            <Field label={t("metrics.weightValue")} error={errText("weight")} style={{ flex: 1 }}>
              <Input keyboardType="decimal-pad" inputMode="decimal" placeholder="72.4" value={form.weight} invalid={!!errors.weight}
                onChangeText={(v) => setField("weight", v)} accessibilityLabel={t("metrics.weightValue")} />
            </Field>
            <Field label={t("metrics.unit")} style={{ flex: 1 }}>
              <Select value={form.weightUnit} onChange={(v) => setField("weightUnit", v)}
                options={[{ value: "kg", label: "kg" }, { value: "lb", label: "lb" }]} accessibilityLabel={t("metrics.unit")} />
            </Field>
          </View>
        )}
      </Card>

      <Card padded={false} style={{ padding: 4 }}>
        <MetricToggle disclosure title={t("form.moreDetails")} onPress={() => setShowDetails((v) => !v)} expanded={showDetails}
          unit={!showDetails && (form.notes || form.tags.length) ? "•" : null} />
        {showDetails && (
          <View style={[bodyStyle, { gap: 10 }]}>
            <Field label={t("form.tags")}>
              <TagInput value={form.tags} suggestions={tagSuggestions} onChange={(tags) => setField("tags", tags)} />
            </Field>
            <Field label={t("form.notes")}>
              <Input multiline placeholder={t("form.notesPlaceholder")} value={form.notes} onChangeText={(v) => setField("notes", v)} />
            </Field>
          </View>
        )}
      </Card>

      <View style={{ gap: 8, paddingBottom: 8 }}>
        {formError ? <FieldError style={{ justifyContent: "center", marginBottom: 4 }}>{formError}</FieldError> : null}
        <Button big icon="checkmark-circle-outline" title={t("actions.save")} onPress={handleSubmit} loading={saving} style={{ alignSelf: "stretch" }} />
        <Button variant="ghost" icon="refresh-outline" title={t("actions.clear")} onPress={reset} style={{ alignSelf: "center" }} />
      </View>
    </View>
  );
}
