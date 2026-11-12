// Reminder scheduling.
//
// - On native (Capacitor iOS/Android): schedules real background notifications
//   via @capacitor/local-notifications. Fires even when the app is closed.
// - On web: uses the Notification API + minute-polling scheduler while the tab
//   is open, with catch-up for missed times.

import { isNative } from "./platform.js";

const FIRED_KEY = "bp-note:remindersFired";

function loadFired() {
  try { return JSON.parse(localStorage.getItem(FIRED_KEY) || "{}"); } catch { return {}; }
}
function saveFired(map) {
  try { localStorage.setItem(FIRED_KEY, JSON.stringify(map)); } catch {}
}

// ---------- Permission ----------

export async function ensureNotificationPermission() {
  if (isNative()) {
    try {
      const { LocalNotifications } = await import("@capacitor/local-notifications");
      const res = await LocalNotifications.requestPermissions();
      return res.display === "granted" ? "granted" : res.display;
    } catch (e) {
      // eslint-disable-next-line no-console
      console.warn("Native notification permission failed:", e);
      return "denied";
    }
  }
  if (typeof Notification === "undefined") return "unsupported";
  if (Notification.permission === "granted") return "granted";
  if (Notification.permission === "denied") return "denied";
  try { return await Notification.requestPermission(); } catch { return "denied"; }
}

export function currentPermission() {
  if (isNative()) return "granted"; // will be corrected on first ensureNotificationPermission()
  if (typeof Notification === "undefined") return "unsupported";
  return Notification.permission;
}

// ---------- Native scheduling (persistent) ----------
//
// LocalNotifications uses integer IDs. We hash our reminder + profile IDs to
// stable numbers per (profile, reminder) pair.

function hashInt(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
  // Ensure a small positive integer (Android has 31-bit int IDs).
  return Math.abs(h) % 2_000_000_000;
}

/**
 * Sync a set of reminders to native. Cancels previously-scheduled ones for
 * this (profile, reminder-id) pair before rescheduling.
 * @param {string} profileId
 * @param {string} profileName
 * @param {Array<{id:string, time:string, label?:string, enabled:boolean}>} reminders
 */
export async function syncNativeReminders(profileId, profileName, reminders) {
  if (!isNative()) return;
  try {
    const { LocalNotifications } = await import("@capacitor/local-notifications");

    // Cancel every id that could be ours for this profile (safe superset).
    const idsToClear = reminders.map((r) => ({ id: hashInt(`${profileId}::${r.id}`) }));
    if (idsToClear.length) {
      try { await LocalNotifications.cancel({ notifications: idsToClear }); } catch {}
    }

    const enabled = reminders.filter((r) => r.enabled && /^\d\d:\d\d$/.test(r.time || ""));
    if (enabled.length === 0) return;

    const notifications = enabled.map((r) => {
      const [h, m] = r.time.split(":").map((x) => parseInt(x, 10));
      return {
        id: hashInt(`${profileId}::${r.id}`),
        title: `BP reminder — ${profileName}`,
        body: r.label || `Time to log a reading (${r.time}).`,
        schedule: {
          on: { hour: h, minute: m },
          allowWhileIdle: true,
          repeats: true,
        },
        smallIcon: "ic_stat_icon",
        channelId: "bp-note-reminders",
      };
    });

    // Ensure channel exists on Android.
    try {
      await LocalNotifications.createChannel({
        id: "bp-note-reminders",
        name: "BP reminders",
        description: "Scheduled reminders to log a reading",
        importance: 4,
        visibility: 1,
      });
    } catch {}

    await LocalNotifications.schedule({ notifications });
  } catch (e) {
    // eslint-disable-next-line no-console
    console.warn("Failed to sync native reminders:", e);
  }
}

/** Cancel *all* previously scheduled native notifications for this app. */
export async function cancelAllNativeReminders() {
  if (!isNative()) return;
  try {
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    const pending = await LocalNotifications.getPending();
    if (pending.notifications?.length) {
      await LocalNotifications.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) });
    }
  } catch {}
}

// ---------- Web scheduling (while tab is open + catch-up) ----------

function todayKey(profileId, reminderId, date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${profileId}::${reminderId}::${y}-${m}-${d}`;
}

function fireWebNotification(title, body) {
  try {
    if (typeof Notification === "undefined") return;
    if (Notification.permission !== "granted") return;
    const n = new Notification(title, {
      body,
      tag: "bp-note-reminder",
      icon: "/pwa-192x192.png",
      badge: "/pwa-64x64.png",
    });
    n.onclick = () => { window.focus(); n.close(); };
  } catch {}
}

export function startReminderScheduler(getState) {
  // On native, notifications are handled by the OS; this becomes a no-op.
  if (isNative()) return () => {};

  let stopped = false;
  const fired = loadFired();

  function tick() {
    if (stopped) return;
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;

    const { profileId, profileName, reminders } = getState() || {};
    if (!reminders || !reminders.length) return;

    const now = new Date();
    const nowMinutes = now.getHours() * 60 + now.getMinutes();

    for (const r of reminders) {
      if (!r.enabled) continue;
      const [hStr, mStr] = String(r.time || "").split(":");
      const h = parseInt(hStr, 10);
      const m = parseInt(mStr, 10);
      if (!Number.isFinite(h) || !Number.isFinite(m)) continue;

      const target = h * 60 + m;
      const key = todayKey(profileId, r.id, now);
      if (fired[key]) continue;

      if (nowMinutes >= target && nowMinutes - target <= 12 * 60) {
        fireWebNotification(
          `BP reminder — ${profileName}`,
          r.label ? r.label : `Time to log a reading (${r.time}).`
        );
        fired[key] = Date.now();
        saveFired(fired);
      }
    }

    const cutoff = Date.now() - 3 * 86400000;
    let dirty = false;
    for (const k of Object.keys(fired)) {
      if (fired[k] < cutoff) { delete fired[k]; dirty = true; }
    }
    if (dirty) saveFired(fired);
  }

  tick();
  const interval = setInterval(tick, 30_000);
  return () => { stopped = true; clearInterval(interval); };
}
