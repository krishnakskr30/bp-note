import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useRegisterSW } from "virtual:pwa-register/react";
import LanguagePicker from "./i18n/LanguagePicker.jsx";
import ThemePicker from "./components/ThemePicker.jsx";
import { useStore } from "./hooks/useStore.js";
import { parseCsv, csvRowToReading } from "./lib/csv.js";
import { collectUsedTags } from "./lib/tags.js";
import {
  startReminderScheduler,
  ensureNotificationPermission,
  syncNativeReminders,
} from "./lib/notifications.js";
import { runBackupIfDue } from "./lib/backup.js";
import { isNative } from "./lib/platform.js";
import ReadingForm from "./components/ReadingForm.jsx";
import Stats from "./components/Stats.jsx";
import TrendChart from "./components/TrendChart.jsx";
import ReadingsTable from "./components/ReadingsTable.jsx";
import ProfilesPage from "./components/ProfilesPage.jsx";
import ProfileAvatar from "./components/ProfileAvatar.jsx";
import BrandMark from "./components/BrandMark.jsx";
import LockScreen from "./components/LockScreen.jsx";
import LockSettings from "./components/LockSettings.jsx";
import Reminders from "./components/Reminders.jsx";
import Backup from "./components/Backup.jsx";
import AppNav from "./components/AppNav.jsx";
import FormatMenu from "./components/FormatMenu.jsx";
import { shareBlob, downloadBlob } from "./lib/share.js";
import { buildCsv } from "./lib/csv.js";

export default function App() {
  const { t } = useTranslation();
  const METRIC_LABELS = {
    bp: t("metrics.bp"),
    pulse: t("metrics.pulse"),
    spo2: t("metrics.spo2"),
    weight: t("metrics.weight"),
  };
  const store = useStore();
  const [days, setDays] = useState(30);
  const [chartMetric, setChartMetric] = useState("bp");
  const [tab, setTab] = useState("home");
  const fileRef = useRef(null);
  const chartRef = useRef(null);

  const weightUnit = store.preferences?.weightUnit ?? "kg";
  const tagSuggestions = useMemo(() => collectUsedTags(store.readings), [store.readings]);

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    immediate: import.meta.env.PROD && !isNative(),
  });

  useEffect(() => {
    if (store.gate !== "ready") return;
    const stop = startReminderScheduler(() => ({
      profileId: store.activeProfile?.id,
      profileName: store.activeProfile?.name,
      reminders: store.reminders,
    }));
    return stop;
  }, [store.gate, store.activeProfile, store.reminders]);

  useEffect(() => {
    if (store.gate !== "ready") return;
    if (store.reminders.length > 0) ensureNotificationPermission();
  }, [store.gate, store.reminders.length]);

  useEffect(() => {
    if (!isNative() || store.gate !== "ready" || !store.activeProfile) return;
    syncNativeReminders(
      store.activeProfile.id,
      store.activeProfile.name,
      store.reminders
    );
  }, [store.gate, store.activeProfile, store.reminders]);

  useEffect(() => {
    if (store.gate !== "ready") return;
    let cancelled = false;
    (async () => {
      const r = await runBackupIfDue();
      if (cancelled) return;
      if (r.ok && r.wrote > 0) {
        // eslint-disable-next-line no-console
        console.log(`Auto-backup: appended ${r.wrote} readings.`);
      }
    })();
    return () => { cancelled = true; };
  }, [store.gate]);

  useEffect(() => {
    if (!store.encryptionOn || store.gate !== "ready") return;
    const lockNow = () => store.lock();
    const onVisibility = () => {
      if (document.visibilityState === "hidden") lockNow();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", lockNow);

    let handle = null;
    let cancelled = false;
    if (isNative()) {
      import("@capacitor/app")
        .then(({ App }) => {
          if (cancelled) return;
          return App.addListener("appStateChange", ({ isActive }) => {
            if (!isActive) lockNow();
          });
        })
        .then((h) => {
          if (!h) return;
          if (cancelled) h.remove();
          else handle = h;
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", lockNow);
      handle?.remove();
    };
  }, [store.encryptionOn, store.gate, store.lock]);

  if (store.gate === "loading") {
    return (
      <div className="app-loading">
        <div className="app-loading-inner">
          <div className="pulse-dot" />
          <div>{t("loading")}</div>
        </div>
      </div>
    );
  }

  if (store.gate === "locked") {
    return (
      <LockScreen
        mode="locked"
        busy={store.vaultBusy}
        errorCode={store.vaultError}
        onSubmit={(secret) => store.unlock(secret)}
        onErase={() => store.eraseAll()}
      />
    );
  }

  if (!store.activeProfile) {
    return (
      <div className="app-loading">
        <div className="app-loading-inner">
          <div className="pulse-dot" />
          <div>{t("loading")}</div>
        </div>
      </div>
    );
  }

  // ---- CSV import (export is handled by the dispatcher) ----
  const handleImportPick = () => fileRef.current?.click();
  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const rows = parseCsv(text);
    if (!rows.length) {
      alert("No rows found.");
      e.target.value = "";
      return;
    }
    const items = rows.map(csvRowToReading).filter(Boolean);
    if (items.length === 0) {
      alert("No valid rows to import.");
      e.target.value = "";
      return;
    }
    store.importReadings(items);
    e.target.value = "";
    alert(`Imported ${items.length} readings into "${store.activeProfile.name}".`);
  };

  // ---- Build the blob for a given format (dynamic imports keep libs lazy) ----
  const buildForFormat = async (format) => {
    if (store.readings.length === 0) return null;
    const profileName = store.activeProfile?.name || "profile";
    const chartDataUrl = chartRef.current?.toImage?.() ?? null;
    const chartMetricLabel = METRIC_LABELS[chartMetric] ?? "Trend";
    const common = { profileName, readings: store.readings, days, weightUnit };

    if (format === "csv")  return buildCsv(store.readings, profileName);
    if (format === "pdf")  return (await import("./lib/pdf.js")).buildPdf({ ...common, chartDataUrl, chartMetricLabel });
    if (format === "xlsx") return (await import("./lib/xlsx.js")).buildXlsx(common);
    if (format === "docx") return (await import("./lib/docx.js")).buildDocx({ ...common, chartDataUrl, chartMetricLabel });
    return null;
  };

  const handleExport = async (format) => {
    if (store.readings.length === 0) { alert("Nothing to export yet."); return; }
    try {
      const built = await buildForFormat(format);
      if (!built) return;
      downloadBlob({ blob: built.blob, filename: built.filename });
    } catch (e) {
      // eslint-disable-next-line no-console
      console.error(`Export (${format}) failed:`, e);
      alert(`Export failed: ${e.message || e}`);
    }
  };

  const handleShare = async (format) => {
    if (store.readings.length === 0) { alert("Nothing to share yet."); return; }
    try {
      const built = await buildForFormat(format);
      if (!built) return;
      await shareBlob({
        ...built,
        title: `BP Note — ${store.activeProfile?.name || "Health Report"}`,
        text: `Health report from BP Note`,
      });
    } catch (e) {
      // eslint-disable-next-line no-console
      console.error(`Share (${format}) failed:`, e);
      alert(`Share failed: ${e.message || e}`);
    }
  };

  const handleClearAll = () => {
    if (store.readings.length === 0) return;
    if (!confirm(t("table.confirmDeleteAll", { count: store.readings.length, profile: store.activeProfile.name }))) return;
    store.clearReadings();
  };
  const handleDelete = (id) => {
    if (!confirm(t("table.confirmDeleteRow"))) return;
    store.removeReading(id);
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand-heading">
          <BrandMark size={36} />
          <div>
            <h1>{t("app.name")}</h1>
            <div className="sub">
              {tab === "home" && t("nav.home")}
              {tab === "log" && t("form.heading")}
              {tab === "history" && t("table.heading")}
              {tab === "profiles" && t("nav.profiles")}
              {tab === "settings" && t("settings.heading")}
            </div>
          </div>
        </div>
        <button
          type="button"
          className="profile-chip"
          onClick={() => setTab("profiles")}
        >
          <ProfileAvatar profile={store.activeProfile} size={28} />
          <span className="profile-chip-name">{store.activeProfile.name}</span>
        </button>
      </header>

      {!isNative() && (needRefresh || offlineReady) && (
        <div className="pwa-toast">
          {needRefresh ? (
            <>
              <span>{t("pwa.newVersion")}</span>
              <button onClick={() => updateServiceWorker(true)}>{t("actions.reload")}</button>
              <button className="secondary" onClick={() => setNeedRefresh(false)}>{t("actions.later")}</button>
            </>
          ) : (
            <>
              <span>{t("pwa.offlineReady")}</span>
              <button className="secondary" onClick={() => setOfflineReady(false)}>{t("actions.dismiss")}</button>
            </>
          )}
        </div>
      )}

      <main className="app-main">
        <div className="tab-panel" hidden={tab !== "home"}>
          <section className="card">
            <h2>{t("summary.heading")}</h2>
            <Stats readings={store.readings} days={30} weightUnit={weightUnit} />
          </section>
          <section className="card">
            <h2>{days ? t("trend.headingLast", { days }) : t("trend.headingAll")}</h2>
            <TrendChart
              ref={chartRef}
              readings={store.readings}
              days={days}
              metric={chartMetric}
              onChangeMetric={setChartMetric}
              weightUnit={weightUnit}
            />
            <div className="footer-note">{t("trend.tip")}</div>
          </section>
        </div>

        <div className="tab-panel" hidden={tab !== "log"}>
          <ReadingForm
            onAdd={(item) => {
              store.addReading(item);
              setTab("home");
            }}
            defaultWeightUnit={weightUnit}
            tagSuggestions={tagSuggestions}
          />
        </div>

        <div className="tab-panel" hidden={tab !== "history"}>
          <div className="badge-row">
            <button className="secondary" onClick={handleImportPick}>{t("actions.importCsv")}</button>
            <FormatMenu
              label={t("actions.export")}
              busyLabel={t("actions.exporting")}
              onPick={handleExport}
              disabled={store.readings.length === 0}
            />
            <FormatMenu
              label={t("actions.share")}
              busyLabel={t("actions.sharing")}
              onPick={handleShare}
              disabled={store.readings.length === 0}
            />
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              style={{ display: "none" }}
              onChange={handleImportFile}
            />
          </div>
          <ReadingsTable
            readings={store.readings}
            days={days}
            weightUnit={weightUnit}
            onChangeDays={setDays}
            onDelete={handleDelete}
            onClearAll={handleClearAll}
          />
        </div>

        <div className="tab-panel" hidden={tab !== "profiles"}>
          <ProfilesPage
            profiles={store.profiles}
            activeProfile={store.activeProfile}
            onSwitch={store.setActiveProfile}
            onAdd={store.addProfile}
            onRename={store.renameProfile}
            onUpdate={store.updateProfile}
            onDelete={store.deleteProfile}
          />
        </div>

        <div className="tab-panel" hidden={tab !== "settings"}>
          <button
            type="button"
            className="card settings-link"
            onClick={() => setTab("profiles")}
          >
            <ProfileAvatar profile={store.activeProfile} size={36} />
            <div className="settings-link-copy">
              <h2>{t("nav.profiles")}</h2>
              <div className="settings-link-sub">{store.activeProfile.name}</div>
            </div>
            <span className="settings-link-go">{t("profile.manage")}</span>
          </button>
          <div className="card">
            <h2>{t("settings.heading")}</h2>
            <LanguagePicker />
            <div style={{ height: 8 }} />
            <ThemePicker />
            <div style={{ height: 8 }} />
            <div className="pref-row">
              <label htmlFor="wu">{t("settings.weightUnit")}</label>
              <select
                id="wu"
                value={weightUnit}
                onChange={(e) => store.setWeightUnit(e.target.value)}
                style={{ width: "auto" }}
              >
                <option value="kg">kg</option>
                <option value="lb">lb</option>
              </select>
            </div>
          </div>
          <LockSettings
            enabled={store.encryptionOn}
            onEnable={store.enableEncryption}
            onLock={store.lock}
            onChangePasscode={store.changePasscode}
            onDisable={store.disableEncryption}
            busy={store.vaultBusy}
          />
          <Backup />
          <Reminders
            reminders={store.reminders}
            onAdd={store.addReminder}
            onToggle={store.toggleReminder}
            onRemove={store.removeReminder}
          />
        </div>
      </main>

      <AppNav tab={tab} onChange={setTab} />
    </div>
  );
}
