import { createContext, useContext, useMemo, useRef, useState } from "react";

/** Cross-tab UI state: chart range/metric and a ref to the chart for exports. */
const UiStateContext = createContext(null);

export function UiStateProvider({ children }) {
  const [days, setDays] = useState(30);
  const [chartMetric, setChartMetric] = useState("bp");
  const chartRef = useRef(null);
  const value = useMemo(() => ({ days, setDays, chartMetric, setChartMetric, chartRef }), [days, chartMetric]);
  return <UiStateContext.Provider value={value}>{children}</UiStateContext.Provider>;
}

export function useUiState() {
  const ctx = useContext(UiStateContext);
  if (!ctx) throw new Error("useUiState must be used inside UiStateProvider");
  return ctx;
}
