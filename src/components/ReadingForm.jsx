import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { categorizeBP } from "../lib/categories.js";
import { categorizeSpo2 } from "../lib/metrics.js";
import { alert } from "../lib/dialogs";
import { useTheme } from "../theme";
import { Button, Card, CategoryBadge, Chip, DateTimeField, Field, Input, Select, T, useResponsive } from "../ui";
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

const BP_CAT_KEY = { Low: "Low", Normal: "Normal", Elevated: "Elevated", "Stage 1": "Stage1", "Stage 2": "Stage2", Crisis: "Crisis" };
const SPO2_CAT_KEY = { Normal: "Normal", "Mild low": "MildLow", "Severe low": "SevereLow" };

/** Card header with a checkbox-style toggle. */
function MetricToggle({ on, title, unit, onPress, expanded }) {
  const { colors, borderWidth } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: !!on, expanded }}
      style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12, paddingHorizontal: 12 }}
    >
      <View
        style={{
          width: 22, height: 22, borderRadius: 7,
          borderWidth: Math.max(2, borderWidth),
          borderColor: on ? colors.accent : colors.border,
          backgroundColor: on ? colors.accent : colors.panel2,
          alignItems: "center", justifyContent: "center",
        }}
      >
        {on ? <Text style={{ color: colors.onAccent, fontSize: 14, lineHeight: 16, fontWeight: "700" }}>✓</Text> : null}
      </View>
      <Text style={{ color: colors.text, fontWeight: "700", fontSize: 15, flex: 1 }}>{title}</Text>
      {unit ? <Text style={{ color: colors.muted, fontSize: 12 }}>{unit}</Text> : null}
    </Pressable>
  );
}

export default function ReadingForm({ onAdd, defaultWeightUnit = "kg", tagSuggestions = [] }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { twoColumns } = useResponsive();
  const [form, setForm] = useState(() => empty(defaultWeightUnit));
  const [showDetails, setShowDetails] = useState(false);

  const setField = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const toggle = (k) => () => setForm((f) => ({ ...f, [k]: !f[k] }));

  const bpCat = useMemo(() => {
    const s = parseInt(form.systolic, 10);
    const d = parseInt(form.diastolic, 10);
    if (!form.useBp || !Number.isFinite(s) || !Number.isFinite(d)) return null;
    return categorizeBP(s, d);
  }, [form.useBp, form.systolic, form.diastolic]);

  const spo2Cat = useMemo(() => {
    const v = parseInt(form.spo2, 10);
    if (!form.useSpo2 || !Number.isFinite(v)) return null;
    return categorizeSpo2(v);
  }, [form.useSpo2, form.spo2]);

  const reset = () => {
    setForm(empty(form.weightUnit));
    setShowDetails(false);
  };

  const handleSubmit = async () => {
    const metrics = {};
    if (form.useBp) {
      const s = parseInt(form.systolic, 10);
      const d = parseInt(form.diastolic, 10);
      if (Number.isFinite(s) && Number.isFinite(d)) metrics.bp = { systolic: s, diastolic: d };
      const p = form.pulse === "" ? null : parseInt(form.pulse, 10);
      if (Number.isFinite(p)) metrics.pulse = p;
    }
    if (form.useSpo2) {
      const v = parseInt(form.spo2, 10);
      if (Number.isFinite(v)) metrics.spo2 = v;
    }
    if (form.useWeight) {
      const v = parseFloat(String(form.weight).replace(",", "."));
      if (Number.isFinite(v)) metrics.weight = { value: v, unit: form.weightUnit };
    }
    if (Object.keys(metrics).length === 0) {
      await alert(t("form.atLeastOne"));
      return;
    }
    onAdd({
      arm: form.arm,
      notes: form.notes.trim(),
      tags: form.tags,
      taken: new Date(form.taken).toISOString(),
      metrics,
    });
    reset();
  };

  const bodyStyle = { paddingHorizontal: 12, paddingBottom: 12 };
  const caption = (txt) => (
    <T variant="hint" style={{ textTransform: "uppercase", letterSpacing: 0.6, fontWeight: "700", fontSize: 11, textAlign: "center" }}>{txt}</T>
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

      <Card padded={false} style={{ opacity: form.useBp ? 1 : 0.78, padding: 4 }}>
        <MetricToggle on={form.useBp} title={t("metrics.bp")} unit="mmHg" onPress={toggle("useBp")} />
        {form.useBp && (
          <View style={bodyStyle}>
            <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "center", gap: 8, paddingBottom: 10 }}>
              <View style={{ flex: 1, gap: 6 }}>
                <Input big keyboardType="number-pad" inputMode="numeric" placeholder="120" value={form.systolic}
                  onChangeText={(v) => setField("systolic", v)} accessibilityLabel={t("metrics.systolic")} maxLength={3} />
                {caption(t("metrics.systolic"))}
              </View>
              <Text style={{ color: colors.muted, fontSize: 32, fontWeight: "600", lineHeight: 64 }}>/</Text>
              <View style={{ flex: 1, gap: 6 }}>
                <Input big keyboardType="number-pad" inputMode="numeric" placeholder="80" value={form.diastolic}
                  onChangeText={(v) => setField("diastolic", v)} accessibilityLabel={t("metrics.diastolic")} maxLength={3} />
                {caption(t("metrics.diastolic"))}
              </View>
            </View>
            {bpCat && (
              <View style={{ alignItems: "center", marginBottom: 12 }}>
                <CategoryBadge cls={bpCat.cls} label={t(`form.cats.${BP_CAT_KEY[bpCat.label] || "Normal"}`)} style={{ paddingVertical: 4, paddingHorizontal: 10 }} />
              </View>
            )}
            <Field label={t("metrics.pulseBpm")} style={{ marginBottom: 12 }}>
              <Input keyboardType="number-pad" inputMode="numeric" placeholder="72" value={form.pulse} onChangeText={(v) => setField("pulse", v)} maxLength={3} />
            </Field>
            <T variant="hint" style={{ marginBottom: 8 }}>{t("form.context")}</T>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }} accessibilityRole="radiogroup" accessibilityLabel={t("form.armPosition")}>
              {POSITIONS.map(({ value, key }) => (
                <Chip key={value} label={t(key)} outline={form.arm !== value} active={form.arm === value}
                  onPress={() => setField("arm", form.arm === value ? "" : value)} />
              ))}
            </View>
          </View>
        )}
      </Card>

      <Card padded={false} style={{ opacity: form.useSpo2 ? 1 : 0.78, padding: 4 }}>
        <MetricToggle on={form.useSpo2} title={t("metrics.spo2")} unit="%" onPress={toggle("useSpo2")} />
        {form.useSpo2 && (
          <View style={bodyStyle}>
            <View style={{ alignItems: "center", gap: 6, paddingBottom: 8 }}>
              <Input big keyboardType="number-pad" inputMode="numeric" placeholder="98" value={form.spo2}
                onChangeText={(v) => setField("spo2", v)} accessibilityLabel={t("metrics.spo2Full")} maxLength={3} style={{ width: 180 }} />
              {caption(t("metrics.spo2Full"))}
            </View>
            {spo2Cat && (
              <View style={{ alignItems: "center" }}>
                <CategoryBadge cls={spo2Cat.cls} label={t(`form.spo2Cats.${SPO2_CAT_KEY[spo2Cat.label] || "Normal"}`)} style={{ paddingVertical: 4, paddingHorizontal: 10 }} />
              </View>
            )}
          </View>
        )}
      </Card>

      <Card padded={false} style={{ opacity: form.useWeight ? 1 : 0.78, padding: 4 }}>
        <MetricToggle on={form.useWeight} title={t("metrics.weight")} unit={form.weightUnit} onPress={toggle("useWeight")} />
        {form.useWeight && (
          <View style={[bodyStyle, { flexDirection: twoColumns ? "row" : "column", gap: 10 }]}>
            <Field label={t("metrics.weightValue")} style={{ flex: 1 }}>
              <Input keyboardType="decimal-pad" inputMode="decimal" placeholder="72.4" value={form.weight} onChangeText={(v) => setField("weight", v)} />
            </Field>
            <Field label={t("metrics.unit")} style={{ flex: 1 }}>
              <Select value={form.weightUnit} onChange={(v) => setField("weightUnit", v)}
                options={[{ value: "kg", label: "kg" }, { value: "lb", label: "lb" }]} accessibilityLabel={t("metrics.unit")} />
            </Field>
          </View>
        )}
      </Card>

      <Card padded={false} style={{ padding: 4 }}>
        <MetricToggle on={showDetails || form.notes || form.tags.length} title={t("form.moreDetails")} onPress={() => setShowDetails((v) => !v)} expanded={showDetails} />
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
        <Button big title={t("actions.save")} onPress={handleSubmit} style={{ alignSelf: "stretch" }} />
        <Button variant="secondary" title={t("actions.clear")} onPress={reset} style={{ alignSelf: "stretch" }} />
      </View>
    </View>
  );
}
