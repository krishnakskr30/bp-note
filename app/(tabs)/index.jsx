import { useTranslation } from "react-i18next";
import { useStore } from "../../src/store/StoreContext";
import { useUiState } from "../../src/store/UiState";
import { Card, Screen, T } from "../../src/ui";
import AppHeader from "../../src/components/AppHeader";
import Stats from "../../src/components/Stats";
import TrendChart from "../../src/components/TrendChart";

export default function HomeScreen() {
  const { t } = useTranslation();
  const store = useStore();
  const { days, chartMetric, setChartMetric, chartRef } = useUiState();
  const weightUnit = store.preferences?.weightUnit ?? "kg";

  return (
    <Screen header={<AppHeader subtitle={t("nav.home")} />}>
      <Card title={t("summary.heading")}>
        <Stats readings={store.readings} days={30} weightUnit={weightUnit} />
      </Card>
      <Card title={days ? t("trend.headingLast", { days }) : t("trend.headingAll")}>
        <TrendChart
          ref={chartRef}
          readings={store.readings}
          days={days}
          metric={chartMetric}
          onChangeMetric={setChartMetric}
          weightUnit={weightUnit}
        />
        <T variant="hint" style={{ marginTop: 8 }}>{t("trend.tip")}</T>
      </Card>
    </Screen>
  );
}
