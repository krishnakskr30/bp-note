import { useMemo } from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { avg, avgFloat } from "../lib/bp.js";
import { convertWeight } from "../lib/metrics.js";
import { useTheme } from "../theme";
import { T, useResponsive } from "../ui";

export default function Stats({ readings, days = 30, weightUnit = "kg" }) {
  const { t } = useTranslation();
  const { colors, borderWidth } = useTheme();
  const { narrow } = useResponsive();

  const stats = useMemo(() => {
    const cutoff = Date.now() - days * 86400000;
    const recent = readings.filter((r) => new Date(r.taken).getTime() >= cutoff);
    const sys = recent.map((r) => r.metrics?.bp?.systolic).filter(Number.isFinite);
    const dia = recent.map((r) => r.metrics?.bp?.diastolic).filter(Number.isFinite);
    const pulses = recent.map((r) => r.metrics?.pulse).filter(Number.isFinite);
    const spo2 = recent.map((r) => r.metrics?.spo2).filter(Number.isFinite);
    const weights = recent
      .map((r) => r.metrics?.weight)
      .filter(Boolean)
      .map((w) => convertWeight(w.value, w.unit, weightUnit));
    return {
      count: recent.length,
      bp: sys.length && dia.length ? `${avg(sys)}/${avg(dia)}` : null,
      pulse: pulses.length ? `${avg(pulses)} bpm` : null,
      spo2: spo2.length ? `${avg(spo2)}%` : null,
      weight: weights.length ? `${avgFloat(weights, 1)} ${weightUnit}` : null,
    };
  }, [readings, days, weightUnit]);

  // Only show metrics the person actually records; a wall of "—" tiles reads as broken.
  const tiles = [
    { k: t("summary.readings"),  v: String(stats.count) },
    { k: t("summary.avgBp"),     v: stats.bp ?? "—" },
    stats.pulse && { k: t("summary.avgPulse"),  v: stats.pulse },
    stats.spo2 && { k: t("summary.avgSpo2"),   v: stats.spo2 },
    stats.weight && { k: t("summary.avgWeight"), v: stats.weight },
  ].filter(Boolean);

  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
      {tiles.map((tile) => (
        <View
          key={tile.k}
          style={{
            flexGrow: 1,
            flexBasis: narrow ? "45%" : 120,
            backgroundColor: colors.panel2,
            borderColor: colors.border,
            borderWidth,
            borderRadius: 12,
            paddingVertical: 12,
            paddingHorizontal: 14,
          }}
        >
          <T variant="hint">{tile.k}</T>
          <T style={{ fontSize: 22, lineHeight: 28, fontWeight: "700", marginTop: 2, fontVariant: ["tabular-nums"] }}>{tile.v}</T>
        </View>
      ))}
    </View>
  );
}
