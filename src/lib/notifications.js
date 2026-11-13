// Reminders on the web: Notification API + a 30-second scheduler while the
// tab is open, with catch-up for missed times. iOS/Android use
// notifications.native.js (real OS notifications).

const FIRED_KEY = "bp-note:remindersFired";

function loadFired() {
  try { return JSON.parse(localStorage.getItem(FIRED_KEY) || "{}"); } catch { return {}; }
}
function saveFired(map) {
  try { localStorage.setItem(FIRED_KEY, JSON.stringify(map)); } catch {}
}

export const SUPPORTS_BACKGROUND = false;

export async function getPermissionState() {
  if (typeof Notification === "undefined") return "unsupported";
  return Notification.permission; // "granted" | "denied" | "default"
}

export async function ensureNotificationPermission() {
  if (typeof Notification === "undefined") return "unsupported";
  if (Notification.permission === "granted") return "granted";
  if (Notification.permission === "denied") return "denied";
  try { return await Notification.requestPermission(); } catch { return "denied"; }
}

export async function syncNativeReminders() {}
export async function cancelAllNativeReminders() {}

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
