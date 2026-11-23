import "../src/i18n";
import { useEffect, useRef } from "react";
import { ActivityIndicator, AppState, Platform, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Stack, SplashScreen } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useTranslation } from "react-i18next";
import { ThemeProvider, useTheme } from "../src/theme";
import { StoreProvider, useStore } from "../src/store/StoreContext";
import { UiStateProvider } from "../src/store/UiState";
import { loadSavedLanguage } from "../src/i18n";
import { registerPwa } from "../src/lib/pwa";
import { cleanupShareCache } from "../src/lib/fileio";
import { runBackupIfDue } from "../src/lib/backup.js";
import { ensureNotificationPermission, startReminderScheduler, syncNativeReminders } from "../src/lib/notifications";
import { T, ToastProvider } from "../src/ui";
import LockScreen from "../src/components/LockScreen";
import PrivacyCover from "../src/components/PrivacyCover";

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <StoreProvider>
          <UiStateProvider>
            <ToastProvider>
              <Shell />
            </ToastProvider>
          </UiStateProvider>
        </StoreProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function Shell() {
  const { colors, loaded: themeLoaded } = useTheme();
  const store = useStore();
  const { t } = useTranslation();
  const hidden = useRef(false);

  useEffect(() => {
    loadSavedLanguage();
    registerPwa();
    cleanupShareCache();
  }, []);

  // Hide the native splash once storage + theme are ready.
  useEffect(() => {
    if (!hidden.current && store.gate !== "loading" && themeLoaded) {
      hidden.current = true;
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [store.gate, themeLoaded]);

  // Web-only in-app reminder scheduler (no-op on native).
  useEffect(() => {
    if (store.gate !== "ready") return;
    return startReminderScheduler(() => ({
      profileId: store.activeProfile?.id,
      profileName: store.activeProfile?.name,
      reminders: store.reminders,
    }));
  }, [store.gate, store.activeProfile, store.reminders]);

  useEffect(() => {
    if (store.gate !== "ready" || store.reminders.length === 0) return;
    ensureNotificationPermission();
  }, [store.gate, store.reminders.length]);

  // Native: keep OS-scheduled notifications in sync with the active profile.
  useEffect(() => {
    if (store.gate !== "ready" || !store.activeProfile) return;
    syncNativeReminders(store.activeProfile.id, store.activeProfile.name, store.reminders);
  }, [store.gate, store.activeProfile, store.reminders]);

  useEffect(() => {
    if (store.gate !== "ready") return;
    let cancelled = false;
    runBackupIfDue().then((r) => {
      if (!cancelled && r.ok && r.wrote > 0) {
        // eslint-disable-next-line no-console
        console.log(`Auto-backup: appended ${r.wrote} readings.`);
      }
    });
    return () => { cancelled = true; };
  }, [store.gate]);

  // Auto-lock when the app leaves the foreground (AppState covers web visibility too).
  useEffect(() => {
    if (!store.encryptionOn || store.gate !== "ready") return;
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background" || state === "inactive" || state === "hidden") store.lock();
    });
    let onHide = null;
    if (Platform.OS === "web" && typeof window !== "undefined") {
      onHide = () => store.lock();
      window.addEventListener("pagehide", onHide);
    }
    return () => {
      sub.remove();
      if (onHide) window.removeEventListener("pagehide", onHide);
    };
  }, [store.encryptionOn, store.gate, store.lock]);

  const statusBar = <StatusBar style={colors.statusBar} backgroundColor={colors.bg} />;

  if (store.gate === "loading" || (store.gate === "ready" && !store.activeProfile)) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: "center", justifyContent: "center", gap: 14 }}>
        {statusBar}
        <ActivityIndicator color={colors.accent} />
        <T variant="muted" style={{ fontSize: 14 }}>{t("loading")}</T>
      </View>
    );
  }

  if (store.gate === "locked") {
    return (
      <>
        {statusBar}
        <LockScreen
          mode="locked"
          busy={store.vaultBusy}
          errorCode={store.vaultError}
          onSubmit={(secret) => store.unlock(secret)}
          onErase={() => store.eraseAll()}
        />
      </>
    );
  }

  return (
    <>
      {statusBar}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: "slide_from_right" }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="profiles" />
      </Stack>
      <PrivacyCover />
    </>
  );
}
