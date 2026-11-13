import { useMemo, useState } from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { fmtDT } from "../lib/bp.js";
import { METRIC_BY_ID, convertWeight, round } from "../lib/metrics.js";
import { collectUsedTags } from "../lib/tags.js";
import { useTheme } from "../theme";
import { Button, Card, CategoryBadge, Chip, Input, Panel, Select, T, useResponsive } from "../ui";

const RANGES = ["all", "7", "30", "90", "365"];

export default function ReadingsList({ readings, days, weightUnit = "kg", onChangeDays, onDelete, onClearAll, toolbarExtra }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { narrow } = useResponsive();
  const [query, setQuery] = useState("");
  const [tagFilter, setTagFilter] = useState("");

  const allTags = useMemo(() => collectUsedTags(readings), [readings]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const cutoff = days ? Date.now() - days * 86400000 : null;
    const tf = tagFilter.trim().toLowerCase();
    return readings
      .filter((r) => !cutoff || new Date(r.taken).getTime() >= cutoff)
      .filter((r) => !tf || (r.tags || []).some((x) => x.toLowerCase() === tf))
      .filter((r) => {
        if (!q) return true;
        const bpCat = METRIC_BY_ID.bp.categorize(r);
        const s = [
          r.notes, r.arm, bpCat?.label,
          METRIC_BY_ID.bp.formatShort(r), METRIC_BY_ID.spo2.formatShort(r), METRIC_BY_ID.weight.formatShort(r),
          ...(r.tags || []),
        ].filter(Boolean).join(" ").toLowerCase();
        return s.includes(q);
      })
      .sort((a, b) => new Date(b.taken) - new Date(a.taken));
  }, [readings, days, query, tagFilter]);

  const tagOptions = [{ value: "", label: t("table.anyTag") }, ...allTags.map((tg) => ({ value: tg, label: tg }))];
  const rangeOptions = RANGES.map((v) => ({ value: v, label: t(`table.range.${v}`) }));

  return (
    <Card title={t("table.heading")}>
      <View style={{ gap: 8, marginBottom: 12 }}>
        <Input placeholder={t("table.searchPlaceholder")} value={query} onChangeText={setQuery} clearButtonMode="while-editing" autoCapitalize="none" />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <Select value={tagFilter} options={tagOptions} onChange={setTagFilter} style={{ minWidth: 140, flexGrow: narrow ? 1 : 0 }} accessibilityLabel={t("table.cols.tags")} />
          <Select value={String(days ?? "all")} options={rangeOptions} onChange={(v) => onChangeDays(v === "all" ? null : parseInt(v, 10))} style={{ flexGrow: narrow ? 1 : 0 }} accessibilityLabel={t("table.range.all")} />
          {toolbarExtra}
          <Button variant="danger" title={t("actions.deleteAll")} onPress={onClearAll} disabled={readings.length === 0} />
        </View>
      </View>

      {rows.length === 0 ? (
        <T variant="muted" style={{ textAlign: "center", paddingVertical: 40, fontSize: 14 }}>{t("table.empty")}</T>
      ) : (
        <View style={{ gap: 8 }}>
          {rows.map((r) => {
            const bpCat = METRIC_BY_ID.bp.categorize(r);
            const spo2Cat = METRIC_BY_ID.spo2.categorize(r);
            const bpText = METRIC_BY_ID.bp.formatShort(r);
            const pulse = r.metrics?.pulse;
            const spo2 = r.metrics?.spo2;
            const weight = r.metrics?.weight
              ? `${round(convertWeight(r.metrics.weight.value, r.metrics.weight.unit, weightUnit), 1)} ${weightUnit}`
              : null;
            const metricsLine = [
              pulse != null ? `${t("table.cols.pulse")} ${pulse}` : null,
              spo2 != null ? `${t("table.cols.spo2")} ${spo2}%` : null,
              weight ? `${t("table.cols.weight")} ${weight}` : null,
              r.arm || null,
            ].filter(Boolean).join("  ·  ");

            return (
              <Panel key={r.id} style={{ gap: 6 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <T variant="hint">{fmtDT(r.taken)}</T>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <T style={{ fontSize: 20, lineHeight: 26, fontWeight: "700" }}>{bpText || "—"}</T>
                      {bpCat && <CategoryBadge cls={bpCat.cls} label={`BP · ${bpCat.label}`} />}
                      {spo2Cat && <CategoryBadge cls={spo2Cat.cls} label={`SpO₂ · ${spo2Cat.label}`} />}
                    </View>
                  </View>
                  <Button variant="row" title={t("actions.delete")} onPress={() => onDelete(r.id)} />
                </View>
                {metricsLine ? <T variant="small" color={colors.muted}>{metricsLine}</T> : null}
                {(r.tags?.length ?? 0) > 0 && (
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4 }}>
                    {r.tags.map((tg) => (
                      <Chip key={tg} label={tg} small onPress={() => setTagFilter(tg)} />
                    ))}
                  </View>
                )}
                {r.notes ? <T variant="small">{r.notes}</T> : null}
              </Panel>
            );
          })}
        </View>
      )}
    </Card>
  );
}
