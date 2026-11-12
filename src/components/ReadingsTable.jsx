import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { fmtDT } from "../lib/bp.js";
import { METRIC_BY_ID, convertWeight, round } from "../lib/metrics.js";
import { collectUsedTags } from "../lib/tags.js";

const POSITION_KEYS = {
  Left: "form.positions.left",
  Right: "form.positions.right",
  Sitting: "form.positions.sitting",
  Standing: "form.positions.standing",
  Lying: "form.positions.lying",
};

export default function ReadingsTable({
  readings,
  days,
  weightUnit = "kg",
  onChangeDays,
  onDelete,
  onClearAll,
}) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const [tagFilter, setTagFilter] = useState("");

  const allTags = useMemo(() => collectUsedTags(readings), [readings]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const cutoff = days ? Date.now() - days * 86400000 : null;
    const tf = tagFilter.trim().toLowerCase();
    return readings
      .filter((r) => !cutoff || new Date(r.taken).getTime() >= cutoff)
      .filter((r) => {
        if (!tf) return true;
        return (r.tags || []).some((t) => t.toLowerCase() === tf);
      })
      .filter((r) => {
        if (!q) return true;
        const bpCat = METRIC_BY_ID.bp.categorize(r);
        const s = [
          r.notes,
          r.arm,
          bpCat?.label,
          METRIC_BY_ID.bp.formatShort(r),
          METRIC_BY_ID.spo2.formatShort(r),
          METRIC_BY_ID.weight.formatShort(r),
          ...(r.tags || []),
        ].filter(Boolean).join(" ").toLowerCase();
        return s.includes(q);
      })
      .sort((a, b) => new Date(b.taken) - new Date(a.taken));
  }, [readings, days, query, tagFilter]);

  return (
    <section className="card full">
      <h2>{t("table.heading")}</h2>
      <div className="toolbar">
        <input
          className="grow"
          type="search"
          placeholder={t("table.searchPlaceholder")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          value={tagFilter}
          onChange={(e) => setTagFilter(e.target.value)}
          style={{ width: "auto", minWidth: 140 }}
        >
          <option value="">{t("table.anyTag")}</option>
          {allTags.map((tg) => (
            <option key={tg} value={tg}>{tg}</option>
          ))}
        </select>
        <select
          value={String(days ?? "all")}
          onChange={(e) => {
            const v = e.target.value;
            onChangeDays(v === "all" ? null : parseInt(v, 10));
          }}
          style={{ width: "auto" }}
        >
          <option value="all">{t("table.range.all")}</option>
          <option value="7">{t("table.range.7")}</option>
          <option value="30">{t("table.range.30")}</option>
          <option value="90">{t("table.range.90")}</option>
          <option value="365">{t("table.range.365")}</option>
        </select>
        <button className="danger" onClick={onClearAll}>{t("actions.deleteAll")}</button>
      </div>

      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>{t("table.cols.when")}</th>
              <th>{t("table.cols.bp")}</th>
              <th>{t("table.cols.pulse")}</th>
              <th>{t("table.cols.spo2")}</th>
              <th>{t("table.cols.weight")}</th>
              <th>{t("table.cols.category")}</th>
              <th>{t("table.cols.tags")}</th>
              <th>{t("table.cols.notes")}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const bpCat = METRIC_BY_ID.bp.categorize(r);
              const spo2Cat = METRIC_BY_ID.spo2.categorize(r);
              const bpText = METRIC_BY_ID.bp.formatShort(r);
              const pulse = r.metrics?.pulse;
              const spo2 = r.metrics?.spo2;
              const weight = r.metrics?.weight
                ? `${round(convertWeight(r.metrics.weight.value, r.metrics.weight.unit, weightUnit), 1)} ${weightUnit}`
                : "—";

              return (
                <tr key={r.id}>
                  <td>{fmtDT(r.taken)}</td>
                  <td>{bpText ? <strong>{bpText}</strong> : "—"}</td>
                  <td>{pulse ?? "—"}</td>
                  <td>{spo2 != null ? `${spo2}%` : "—"}</td>
                  <td>{weight}</td>
                  <td>
                    {bpCat && <span className={`cat ${bpCat.cls}`}>BP · {bpCat.label}</span>}
                    {bpCat && spo2Cat && " "}
                    {spo2Cat && <span className={`cat ${spo2Cat.cls}`}>SpO₂ · {spo2Cat.label}</span>}
                    {!bpCat && !spo2Cat && "—"}
                  </td>
                  <td>
                    {(r.tags?.length ?? 0) === 0 ? (
                      "—"
                    ) : (
                      <div className="row-tags">
                        {r.tags.map((tg) => (
                          <button
                            key={tg}
                            type="button"
                            className="chip tiny"
                            onClick={() => setTagFilter(tg)}
                          >
                            {tg}
                          </button>
                        ))}
                      </div>
                    )}
                  </td>
                  <td>{r.notes}</td>
                  <td>
                    <button className="row-btn" onClick={() => onDelete(r.id)}>
                      {t("actions.delete")}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {rows.length === 0 && (
          <div className="empty">{t("table.empty")}</div>
        )}
      </div>
    </section>
  );
}
