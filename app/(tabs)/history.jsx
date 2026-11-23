import { useCallback } from "react";
import { View } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { useTranslation } from "react-i18next";
import { useStore } from "../../src/store/StoreContext";
import { useUiState } from "../../src/store/UiState";
import { parseCsv, csvRowToReading, buildCsv } from "../../src/lib/csv.js";
import { readPickedText, saveFile, shareFile } from "../../src/lib/fileio";
import { captureChartPng } from "../../src/lib/chartImage";
import { alert, confirm } from "../../src/lib/dialogs";
import { Button, Screen } from "../../src/ui";
import AppHeader from "../../src/components/AppHeader";
import FormatMenu from "../../src/components/FormatMenu";
import ReadingsList from "../../src/components/ReadingsList";

export default function HistoryScreen() {
  const { t } = useTranslation();
  const store = useStore();
  const { days, setDays, chartMetric, chartRef } = useUiState();
  const weightUnit = store.preferences?.weightUnit ?? "kg";

  const METRIC_LABELS = {
    bp: t("metrics.bp"),
    pulse: t("metrics.pulse"),
    spo2: t("metrics.spo2"),
    weight: t("metrics.weight"),
  };

  const handleImport = useCallback(async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ["text/csv", "text/comma-separated-values", "text/plain", "public.comma-separated-values-text", "*/*"],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (res.canceled || !res.assets?.length) return;
      const text = await readPickedText(res.assets[0]);
      const rows = parseCsv(text);
      if (!rows.length) { await alert("No rows found."); return; }
      const items = rows.map(csvRowToReading).filter(Boolean);
      if (items.length === 0) { await alert("No valid rows to import."); return; }
      await store.importReadings(items);
      await alert(`Imported ${items.length} readings into "${store.activeProfile.name}".`);
    } catch (e) {
      // eslint-disable-next-line no-console
      console.error("Import failed:", e);
      await alert(`Import failed: ${e.message || e}`);
    }
  }, [store]);

  const buildForFormat = async (format) => {
    if (store.readings.length === 0) return null;
    const profileName = store.activeProfile?.name || "profile";
    const chartMetricLabel = METRIC_LABELS[chartMetric] ?? "Trend";
    const common = { profileName, readings: store.readings, days, weightUnit };

    if (format === "csv") return buildCsv(store.readings, profileName);
    if (format === "pdf") return (await import("../../src/lib/pdf.js")).buildPdf({ ...common, chartMetric, chartMetricLabel, t });
    if (format === "xlsx") return (await import("../../src/lib/xlsx.js")).buildXlsx(common);
    if (format === "docx") {
      const chartPng = await captureChartPng(chartRef);
      return (await import("../../src/lib/docx.js")).buildDocx({ ...common, chartPng, chartMetricLabel });
    }
    return null;
  };

  const handleExport = async (format) => {
    if (store.readings.length === 0) { await alert("Nothing to export yet."); return; }
    try {
      const built = await buildForFormat(format);
      if (!built) return;
      const r = await saveFile(built);
      if (r.method === "saved") await alert(t("actions.savedTo", { path: r.path }));
    } catch (e) {
      // eslint-disable-next-line no-console
      console.error(`Export (${format}) failed:`, e);
      await alert(`Export failed: ${e.message || e}`);
    }
  };

  const handleShare = async (format) => {
    if (store.readings.length === 0) { await alert("Nothing to share yet."); return; }
    try {
      const built = await buildForFormat(format);
      if (!built) return;
      await shareFile({
        ...built,
        title: `BP Note — ${store.activeProfile?.name || "Health Report"}`,
        text: "Health report from BP Note",
      });
    } catch (e) {
      // eslint-disable-next-line no-console
      console.error(`Share (${format}) failed:`, e);
      await alert(`Share failed: ${e.message || e}`);
    }
  };

  const handleClearAll = async () => {
    if (store.readings.length === 0) return;
    const ok = await confirm(
      t("table.confirmDeleteAll", { count: store.readings.length, profile: store.activeProfile.name }),
      { destructive: true, confirmText: t("actions.deleteAll") }
    );
    if (ok) store.clearReadings();
  };

  const handleDelete = async (id) => {
    if (await confirm(t("table.confirmDeleteRow"), { destructive: true, confirmText: t("actions.delete") })) store.removeReading(id);
  };

  return (
    <Screen header={<AppHeader subtitle={t("table.heading")} />}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
        <Button variant="secondary" icon="folder-open-outline" title={t("actions.importCsv")} onPress={handleImport} />
        <FormatMenu label={t("actions.export")} icon="download-outline" busyLabel={t("actions.exporting")} onPick={handleExport} disabled={store.readings.length === 0} />
        <FormatMenu label={t("actions.share")} busyLabel={t("actions.sharing")} onPick={handleShare} disabled={store.readings.length === 0} variant="secondary" icon="share-outline" />
      </View>
      <ReadingsList
        readings={store.readings}
        days={days}
        weightUnit={weightUnit}
        onChangeDays={setDays}
        onDelete={handleDelete}
        onClearAll={handleClearAll}
      />
    </Screen>
  );
}
