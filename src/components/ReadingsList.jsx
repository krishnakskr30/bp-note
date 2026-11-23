import { useMemo, useState } from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { fmtDT } from "../lib/bp.js";
import { BP_CAT_KEY, SPO2_CAT_KEY } from "../lib/categories.js";
import { METRIC_BY_ID, convertWeight, round } from "../lib/metrics.js";
import { collectUsedTags } from "../lib/tags.js";
import { useTheme } from "../theme";
import { Button, Card, CategoryBadge, Chip, Input, Panel, Select, T, useResponsive } from "../ui";

const RANGES = ["all", "7", "30", "90", "365"];

const dayKey = (iso) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};

/** Group already-sorted readings into [{ key, label, items }] by local calendar day. */
function groupByDay(rows, t) {
  const now = new Date();
  const today = dayKey(now.toISOString());
  const yesterday = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).toISOString());
  const groups = [];
  for (const r of rows) {
    const key = dayKey(r.taken);
    let g = groups[groups.length - 1];
    if (!g || g.key !== key) {
      const label = key === today ? t("table.today")
        : key === yesterday ? t("table.yesterday")
        : new Date(r.taken).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
      g = { key, label, items: [] };
      groups.push(g);
    }
    g.items.push(r);
  }
  return groups;
}

const timeOf = (iso) => new Date(iso).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });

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

  const groups = useMemo(() => groupByDay(rows, t), [rows, t]);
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
        </View>
      </View>

      {rows.length === 0 ? (
        <T variant="muted" style={{ textAlign: "center", paddingVertical: 40, fontSize: 14 }}>{t("table.empty")}</T>
      ) : (
        <View style={{ gap: 16 }}>
          {groups.map((g) => (
            <View key={g.key} style={{ gap: 8 }}>
              <T variant="label" accessibilityRole="header" style={{ marginBottom: 0 }}>{g.label}</T>
              {g.items.map((r) => {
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
                    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
                      <View style={{ flex: 1, gap: 2 }}>
                        <T variant="hint">{timeOf(r.taken)}</T>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                          {bpText ? <T style={{ fontSize: 24, lineHeight: 30, fontWeight: "700", fontVariant: ["tabular-nums"] }}>{bpText}</T> : null}
                          {bpCat && <CategoryBadge cls={bpCat.cls} label={t(`form.cats.${BP_CAT_KEY[bpCat.label] || "Normal"}`)} />}
                          {spo2Cat && <CategoryBadge cls={spo2Cat.cls} label={`SpO₂ · ${t(`form.spo2Cats.${SPO2_CAT_KEY[spo2Cat.label] || "Normal"}`)}`} />}
                        </View>
                      </View>
                      <Button variant="ghost" icon="trash-outline" onPress={() => onDelete(r.id)}
                        accessibilityLabel={t("table.deleteReading", { when: fmtDT(r.taken) })} style={{ marginRight: -8, marginTop: -4 }} />
                    </View>
                    {metricsLine ? <T variant="small" color={colors.muted}>{metricsLine}</T> : null}
                    {(r.tags?.length ?? 0) > 0 && (
                      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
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
          ))}
        </View>
      )}

      {readings.length > 0 ? (
        <Button variant="danger" small icon="trash-outline" title={t("actions.deleteAll")} onPress={onClearAll} style={{ alignSelf: "center", marginTop: 20 }} />
      ) : null}
    </Card>
  );
}
