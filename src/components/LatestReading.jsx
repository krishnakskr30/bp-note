import { View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useTranslation } from "react-i18next";
import { fmtDT } from "../lib/bp.js";
import { BP_CAT_KEY, SPO2_CAT_KEY } from "../lib/categories.js";
import { METRIC_BY_ID, convertWeight, round } from "../lib/metrics.js";
import { categoryColors, useTheme } from "../theme";
import { Card, CategoryBadge, T } from "../ui";

/** The most recent reading, with its category explained in plain language. */
export default function LatestReading({ reading, weightUnit = "kg" }) {
  const { t } = useTranslation();
  const { colors, contrast } = useTheme();

  const bpCat = METRIC_BY_ID.bp.categorize(reading);
  const spo2Cat = METRIC_BY_ID.spo2.categorize(reading);
  const bpText = METRIC_BY_ID.bp.formatShort(reading);
  const m = reading.metrics || {};
  const weight = m.weight ? `${round(convertWeight(m.weight.value, m.weight.unit, weightUnit), 1)} ${weightUnit}` : null;
  const details = [
    m.pulse != null ? { icon: "heart-outline", label: t("metrics.pulse"), value: `${m.pulse} bpm` } : null,
    m.spo2 != null ? { icon: "water-outline", label: t("metrics.spo2"), value: `${m.spo2}%` } : null,
    weight ? { icon: "scale-outline", label: t("metrics.weight"), value: weight } : null,
  ].filter(Boolean);
  const catKey = bpCat ? BP_CAT_KEY[bpCat.label] : null;
  const accentBar = bpCat ? categoryColors(colors, bpCat.cls, contrast).fg : colors.accent;

  return (
    <Card style={{ borderLeftWidth: 5, borderLeftColor: accentBar }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 8 }}>
        <T variant="title" style={{ marginBottom: 0 }}>{t("home.latest")}</T>
        <T variant="hint">{fmtDT(reading.taken)}</T>
      </View>

      {bpText ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <T style={{ fontSize: 44, lineHeight: 52, fontWeight: "800", fontVariant: ["tabular-nums"] }}
            accessibilityLabel={`${t("metrics.bp")} ${bpText} mmHg`}>
            {bpText}
          </T>
          <T variant="muted" style={{ marginTop: 10 }}>mmHg</T>
          {bpCat ? <CategoryBadge large cls={bpCat.cls} label={t(`form.cats.${catKey}`)} /> : null}
        </View>
      ) : null}

      {catKey ? (
        <View style={{ flexDirection: "row", gap: 8, marginTop: 8, alignItems: "flex-start" }}>
          <Ionicons name={bpCat.cls === "cat-crisis" ? "warning" : "information-circle-outline"} size={20} color={accentBar}
            style={{ marginTop: 2 }} accessibilityElementsHidden importantForAccessibility="no" />
          <T style={{ flex: 1, fontWeight: bpCat.cls === "cat-crisis" ? "700" : "400" }}>{t(`advice.${catKey}`)}</T>
        </View>
      ) : null}

      {details.length ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 16, marginTop: 14 }}>
          {details.map((d) => (
            <View key={d.label} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Ionicons name={d.icon} size={18} color={colors.muted} accessibilityElementsHidden importantForAccessibility="no" />
              <T variant="muted">{d.label}</T>
              <T style={{ fontWeight: "700" }}>{d.value}</T>
            </View>
          ))}
          {spo2Cat ? <CategoryBadge cls={spo2Cat.cls} label={`SpO₂ · ${t(`form.spo2Cats.${SPO2_CAT_KEY[spo2Cat.label] || "Normal"}`)}`} /> : null}
        </View>
      ) : null}

      {catKey ? <T variant="hint" style={{ marginTop: 12 }}>{t("home.disclaimer")}</T> : null}
    </Card>
  );
}
