import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { resolveTheme, subscribeTheme } from "../lib/theme.js";
import { useTranslation } from "react-i18next";
import { Line } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  TimeScale,
  Tooltip,
  Legend,
  Filler,
} from "chart.js";
import "chartjs-adapter-date-fns";
import { convertWeight } from "../lib/metrics.js";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  TimeScale,
  Tooltip,
  Legend,
  Filler
);

function cssVar(name, fallback) {
  if (typeof window === "undefined") return fallback;
  const v = getComputedStyle(document.body).getPropertyValue(name).trim();
  return v || fallback;
}

const TrendChart = forwardRef(function TrendChart(
  { readings, days, metric = "bp", onChangeMetric, weightUnit = "kg" },
  ref
) {
  const { t } = useTranslation();
  const [theme, setTheme] = useState(() => resolveTheme());
  useEffect(() => subscribeTheme(() => setTheme(resolveTheme())), []);
  const METRIC_OPTIONS = [
    { id: "bp",     label: t("metrics.bp") },
    { id: "pulse",  label: t("metrics.pulse") },
    { id: "spo2",   label: t("metrics.spo2") },
    { id: "weight", label: t("metrics.weight") },
  ];
  const chartRef = useRef(null);

  useImperativeHandle(ref, () => ({
    toImage() {
      const c = chartRef.current;
      if (!c) return null;
      try { return c.toBase64Image("image/png", 1); } catch { return null; }
    },
    getSelectedMetric() { return metric; },
  }));

  const { data, options, hasData } = useMemo(() => {
    const cutoff = days ? Date.now() - days * 86400000 : null;
    const inRange = [...readings]
      .filter((r) => !cutoff || new Date(r.taken).getTime() >= cutoff)
      .sort((a, b) => new Date(a.taken) - new Date(b.taken));

    const text = cssVar("--text", "#e8ecff");
    const grid = cssVar("--border", "#262a48");
    const accent = cssVar("--accent", "#7c8cff");
    const accent2 = cssVar("--accent-2", "#6ee7b7");
    const warn = cssVar("--warn", "#ffb86b");

    let datasets = [];
    let suggestedMin = 0;
    let suggestedMax = 100;

    if (metric === "bp") {
      const sys = inRange.filter((r) => r.metrics?.bp).map((r) => ({ x: new Date(r.taken), y: r.metrics.bp.systolic }));
      const dia = inRange.filter((r) => r.metrics?.bp).map((r) => ({ x: new Date(r.taken), y: r.metrics.bp.diastolic }));
      datasets = [
        { label: t("metrics.systolic"),  data: sys, borderColor: accent,  backgroundColor: accent,  tension: 0.25, pointRadius: 3 },
        { label: t("metrics.diastolic"), data: dia, borderColor: accent2, backgroundColor: accent2, tension: 0.25, pointRadius: 3 },
      ];
      suggestedMin = 40; suggestedMax = 180;
    } else if (metric === "pulse") {
      const pts = inRange.filter((r) => r.metrics?.pulse != null).map((r) => ({ x: new Date(r.taken), y: r.metrics.pulse }));
      datasets = [
        { label: t("metrics.pulseBpm"), data: pts, borderColor: warn, backgroundColor: warn, tension: 0.25, pointRadius: 3 },
      ];
      suggestedMin = 40; suggestedMax = 140;
    } else if (metric === "spo2") {
      const pts = inRange.filter((r) => r.metrics?.spo2 != null).map((r) => ({ x: new Date(r.taken), y: r.metrics.spo2 }));
      datasets = [
        { label: `${t("metrics.spo2")} (%)`, data: pts, borderColor: accent2, backgroundColor: accent2, tension: 0.25, pointRadius: 3 },
      ];
      suggestedMin = 85; suggestedMax = 100;
    } else if (metric === "weight") {
      const pts = inRange
        .filter((r) => r.metrics?.weight)
        .map((r) => ({
          x: new Date(r.taken),
          y: convertWeight(r.metrics.weight.value, r.metrics.weight.unit, weightUnit),
        }));
      datasets = [
        { label: `${t("metrics.weight")} (${weightUnit})`, data: pts, borderColor: accent, backgroundColor: accent, tension: 0.25, pointRadius: 3 },
      ];
      // auto scale
      if (pts.length) {
        const vals = pts.map((p) => p.y);
        const lo = Math.min(...vals), hi = Math.max(...vals);
        const pad = Math.max(1, (hi - lo) * 0.15);
        suggestedMin = lo - pad;
        suggestedMax = hi + pad;
      } else {
        suggestedMin = 40; suggestedMax = 100;
      }
    }

    const hasData = datasets.some((ds) => ds.data.length > 0);

    return {
      hasData,
      data: { datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: { labels: { color: text } },
          tooltip: {
            callbacks: {
              title: (items) => (items.length ? new Date(items[0].parsed.x).toLocaleString() : ""),
            },
          },
        },
        scales: {
          x: {
            type: "time",
            time: { tooltipFormat: "PPpp" },
            ticks: { color: text },
            grid: { color: grid },
          },
          y: {
            beginAtZero: false,
            suggestedMin,
            suggestedMax,
            ticks: { color: text },
            grid: { color: grid },
          },
        },
      },
    };
  }, [readings, days, metric, weightUnit, t, theme]);

  return (
    <div className="trend">
      <div className="metric-tabs">
        {METRIC_OPTIONS.map((m) => (
          <button
            key={m.id}
            type="button"
            className={`metric-tab ${metric === m.id ? "active" : ""}`}
            onClick={() => onChangeMetric?.(m.id)}
          >
            {m.label}
          </button>
        ))}
      </div>
      <div className="chart-wrap">
        {hasData ? (
          <Line ref={chartRef} data={data} options={options} />
        ) : (
          <div className="empty" style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
            {t("trend.empty")}
          </div>
        )}
      </div>
    </div>
  );
});

export default TrendChart;
