import { useMemo } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useTranslation } from "react-i18next";
import { useStore } from "../../src/store/StoreContext";
import { useUiState } from "../../src/store/UiState";
import { useTheme } from "../../src/theme";
import { Button, Card, Screen, T } from "../../src/ui";
import AppHeader from "../../src/components/AppHeader";
import LatestReading from "../../src/components/LatestReading";
import Stats from "../../src/components/Stats";
import TrendChart from "../../src/components/TrendChart";

export default function HomeScreen() {
  const { t } = useTranslation();
  const store = useStore();
  const router = useRouter();
  const { colors } = useTheme();
  const { days, chartMetric, setChartMetric, chartRef } = useUiState();
  const weightUnit = store.preferences?.weightUnit ?? "kg";

  const latest = useMemo(
    () => store.readings.reduce((a, r) => (!a || new Date(r.taken) > new Date(a.taken) ? r : a), null),
    [store.readings]
  );

  const logButton = (
    <Button big icon="add-circle-outline" title={t("home.logCta")} onPress={() => router.navigate("/log")} style={{ alignSelf: "stretch" }} />
  );

  if (!latest) {
    return (
      <Screen header={<AppHeader subtitle={t("nav.home")} />}>
        <Card style={{ alignItems: "center", paddingVertical: 36, gap: 12 }}>
          <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: colors.chipBg, alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="heart-outline" size={36} color={colors.accent} accessibilityElementsHidden importantForAccessibility="no" />
          </View>
          <T variant="h1" style={{ textAlign: "center" }} accessibilityRole="header">{t("home.emptyTitle")}</T>
          <T variant="muted" style={{ textAlign: "center", maxWidth: 420 }}>{t("home.emptyBody")}</T>
          <View style={{ alignSelf: "stretch", maxWidth: 420, width: "100%", marginTop: 8 }}>{logButton}</View>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen header={<AppHeader subtitle={t("nav.home")} />}>
      <LatestReading reading={latest} weightUnit={weightUnit} />
      {logButton}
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
      <Button variant="ghost" icon="list-outline" title={t("home.viewAll")} onPress={() => router.navigate("/history")} style={{ alignSelf: "center" }} />
    </Screen>
  );
}
