// Reminders on iOS/Android: real OS notifications via expo-notifications.
// They fire even when the app is closed.

import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

const CHANNEL_ID = "bp-note-reminders";

export const SUPPORTS_BACKGROUND = true;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

let channelReady = false;
async function ensureChannel() {
  if (Platform.OS !== "android" || channelReady) return;
  try {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: "BP reminders",
      description: "Scheduled reminders to log a reading",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
    });
    channelReady = true;
  } catch {}
}

function normalize(status) {
  if (!status) return "default";
  if (status.granted) return "granted";
  if (status.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) return "granted";
  if (status.status === "denied" && status.canAskAgain === false) return "denied";
  return "default";
}

export async function getPermissionState() {
  try {
    return normalize(await Notifications.getPermissionsAsync());
  } catch {
    return "unsupported";
  }
}

export async function ensureNotificationPermission() {
  await ensureChannel();
  const current = await getPermissionState();
  if (current === "granted") return current;
  try {
    return normalize(await Notifications.requestPermissionsAsync());
  } catch (e) {
    // eslint-disable-next-line no-console
    console.warn("Notification permission request failed:", e);
    return "denied";
  }
}

/**
 * Reschedule the given profile's reminders. Identifiers are
 * `${profileId}::${reminderId}` so stale ones can be cancelled precisely.
 */
export async function syncNativeReminders(profileId, profileName, reminders) {
  try {
    await ensureChannel();
    const prefix = `${profileId}::`;
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      scheduled
        .filter((n) => typeof n.identifier === "string" && n.identifier.startsWith(prefix))
        .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier).catch(() => {}))
    );

    const enabled = (reminders || []).filter((r) => r.enabled && /^\d\d:\d\d$/.test(r.time || ""));
    for (const r of enabled) {
      const [h, m] = r.time.split(":").map((x) => parseInt(x, 10));
      await Notifications.scheduleNotificationAsync({
        identifier: `${profileId}::${r.id}`,
        content: {
          title: `BP reminder — ${profileName}`,
          body: r.label || `Time to log a reading (${r.time}).`,
          sound: "default",
          data: { profileId, reminderId: r.id },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: h,
          minute: m,
          channelId: CHANNEL_ID,
        },
      });
    }
  } catch (e) {
    // eslint-disable-next-line no-console
    console.warn("Failed to sync reminders:", e);
  }
}

export async function cancelAllNativeReminders() {
  try { await Notifications.cancelAllScheduledNotificationsAsync(); } catch {}
}

/** The OS delivers reminders; nothing to poll in-app. */
export function startReminderScheduler() {
  return () => {};
}
