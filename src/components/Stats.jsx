import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { avg, avgFloat } from "../lib/bp.js";
import { convertWeight } from "../lib/metrics.js";

export default function Stats({ readings, days = 30, weightUnit = "kg" }) {
  const { t } = useTranslation();
  const stats = useMemo(() => {
    const cutoff = Date.now() - days * 86400000;
    const recent = readings.filter((r) => new Date(r.taken).getTime() >= cutoff);

    const sys = recent.map((r) => r.metrics?.bp?.systolic).filter((v) => Number.isFinite(v));
    const dia = recent.map((r) => r.metrics?.bp?.diastolic).filter((v) => Number.isFinite(v));
    const pulses = recent.map((r) => r.metrics?.pulse).filter((v) => Number.isFinite(v));
    const spo2 = recent.map((r) => r.metrics?.spo2).filter((v) => Number.isFinite(v));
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

  const tiles = [
    { k: t("summary.readings"),  v: String(stats.count) },
    { k: t("summary.avgBp"),     v: stats.bp ?? "—" },
    { k: t("summary.avgPulse"),  v: stats.pulse ?? "—" },
    { k: t("summary.avgSpo2"),   v: stats.spo2 ?? "—" },
    { k: t("summary.avgWeight"), v: stats.weight ?? "—" },
  ];

  return (
    <div className="stats">
      {tiles.map((tile) => (
        <div key={tile.k} className="stat">
          <div className="k">{tile.k}</div>
          <div className="v">{tile.v}</div>
        </div>
      ))}
    </div>
  );
}
