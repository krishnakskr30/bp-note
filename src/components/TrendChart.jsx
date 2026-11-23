import { forwardRef, useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from "react-native-svg";
import { useTranslation } from "react-i18next";
import { buildChartSeries, xTicks, yTicks } from "../lib/chartData.js";
import { useTheme } from "../theme";
import { Chip, T, useResponsive } from "../ui";

const PAD = { l: 40, r: 12, t: 28, b: 28 };

/**
 * Time-series trend chart (SVG, identical on web/iOS/Android).
 * The forwarded ref points at the chart container so it can be rasterised
 * for Word export (see lib/chartImage).
 */
const TrendChart = forwardRef(function TrendChart(
  { readings, days, metric = "bp", onChangeMetric, weightUnit = "kg" },
  ref
) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { narrow } = useResponsive();
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState(null);
  const height = narrow ? 220 : 320;

  const METRIC_OPTIONS = [
    { id: "bp",     label: t("metrics.bp") },
    { id: "pulse",  label: t("metrics.pulse") },
    { id: "spo2",   label: t("metrics.spo2") },
    { id: "weight", label: t("metrics.weight") },
  ];

  const chart = useMemo(
    () => buildChartSeries({ readings, days, metric, weightUnit, t, colors }),
    [readings, days, metric, weightUnit, t, colors]
  );

  const geom = useMemo(() => {
    if (!width) return null;
    const plotW = width - PAD.l - PAD.r;
    const plotH = height - PAD.t - PAD.b;
    const { ticks, min, max } = yTicks(chart.yMin, chart.yMax, 5);
    const sx = (x) => PAD.l + ((x - chart.xMin) / (chart.xMax - chart.xMin || 1)) * plotW;
    const sy = (y) => PAD.t + plotH - ((y - min) / (max - min || 1)) * plotH;
    return { plotW, plotH, ticks, min, max, sx, sy, xt: xTicks(chart.xMin, chart.xMax, narrow ? 3 : 5) };
  }, [width, height, chart, narrow]);

  const handlePress = (e) => {
    if (!geom || !chart.hasData) return;
    const x = e.nativeEvent.locationX;
    let best = null;
    for (const s of chart.series) {
      for (const p of s.points) {
        const d = Math.abs(geom.sx(p.x) - x);
        if (!best || d < best.d) best = { d, p };
      }
    }
    if (!best || best.d > 24) { setPicked(null); return; }
    const values = chart.series
      .map((s) => ({ label: s.label, v: s.points.find((q) => q.x === best.p.x)?.y, color: s.color }))
      .filter((v) => v.v != null);
    setPicked({ x: best.p.x, values });
  };

  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {METRIC_OPTIONS.map((m) => (
          <Chip key={m.id} label={m.label} outline active={metric === m.id} onPress={() => { setPicked(null); onChangeMetric?.(m.id); }} />
        ))}
      </View>

      <View
        ref={ref}
        collapsable={false}
        onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}
        style={{ height, backgroundColor: colors.panel, borderRadius: 10 }}
      >
        {!chart.hasData ? (
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 12 }}>
            <T variant="muted" style={{ textAlign: "center", fontSize: 14 }}>{t("trend.empty")}</T>
          </View>
        ) : geom ? (
          <Pressable onPress={handlePress} style={{ flex: 1 }} accessibilityLabel={t("trend.headingAll")}>
            <Svg width={width} height={height}>
              {geom.ticks.map((tv) => (
                <G key={`y${tv}`}>
                  <Line x1={PAD.l} x2={width - PAD.r} y1={geom.sy(tv)} y2={geom.sy(tv)} stroke={colors.border} strokeWidth={1} />
                  <SvgText x={PAD.l - 6} y={geom.sy(tv) + 3} fontSize={12} fill={colors.muted} textAnchor="end">{String(tv)}</SvgText>
                </G>
              ))}
              {geom.xt.map((tk, i) => {
                const anchor = i === 0 ? "start" : i === geom.xt.length - 1 ? "end" : "middle";
                return (
                  <SvgText key={`x${i}`} x={geom.sx(tk.x)} y={height - 8} fontSize={12} fill={colors.muted} textAnchor={anchor}>
                    {tk.label}
                  </SvgText>
                );
              })}
              {chart.series.map((s) => (
                <G key={s.id}>
                  {s.points.length > 1 && (
                    <Polyline
                      points={s.points.map((p) => `${geom.sx(p.x)},${geom.sy(p.y)}`).join(" ")}
                      fill="none"
                      stroke={s.color}
                      strokeWidth={2}
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />
                  )}
                  {s.points.map((p, i) => (
                    <Circle key={i} cx={geom.sx(p.x)} cy={geom.sy(p.y)} r={picked?.x === p.x ? 5 : 3} fill={s.color} />
                  ))}
                </G>
              ))}
              {picked && (
                <Line x1={geom.sx(picked.x)} x2={geom.sx(picked.x)} y1={PAD.t} y2={PAD.t + geom.plotH} stroke={colors.muted} strokeWidth={1} strokeDasharray="3 3" />
              )}
              <G>
                {chart.series.map((s, i) => (
                  <G key={`lg${s.id}`}>
                    <Rect x={PAD.l + i * 110} y={6} width={12} height={4} rx={2} fill={s.color} />
                    <SvgText x={PAD.l + i * 110 + 16} y={12} fontSize={12} fill={colors.muted}>{s.label}</SvgText>
                  </G>
                ))}
              </G>
            </Svg>
          </Pressable>
        ) : null}
      </View>

      {picked ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
          <T variant="hint">{new Date(picked.x).toLocaleString()}</T>
          {picked.values.map((v) => (
            <T key={v.label} variant="small" style={{ fontWeight: "700" }} color={v.color}>
              {v.label}: {Math.round(v.v * 10) / 10}
            </T>
          ))}
        </View>
      ) : null}
    </View>
  );
});

export default TrendChart;
