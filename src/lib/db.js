// Persistence layer for BP Note, built on the JSON key-value store in ./kv.
//
// Keys (when a passcode is on, sensitive fields live in `enc` via AES-GCM;
// otherwise records stay plaintext):
//   profiles            — [{ id, color, enc?: { name, photo, gender, birthDate } }]
//   readings:<pid>      — [{ id, profileId, taken, enc?: { arm, notes, tags, metrics } }]
//   reminders:<pid>     — [{ id, profileId, enabled, enc?: { time, label } }]
//   prefs:<pid>         — { profileId, enc?: { weightUnit } }
//   meta:<key>          — activeProfileId, vault salt/verifier, backup config, flags
//
// The record shapes are identical to the old IndexedDB layout, so data
// migrated from the previous web app (see legacyMigration.js) is used as-is.

import * as kv from "./kv";
import { PROFILE_COLORS, uid } from "./bp.js";
import { decryptJson, encryptJson } from "./crypto.js";
import { getSessionKey, peekSessionKey } from "./session.js";
import { readLegacyData } from "./legacyMigration";

const K = {
  profiles: "profiles",
  readings: (pid) => `readings:${pid}`,
  reminders: (pid) => `reminders:${pid}`,
  prefs: (pid) => `prefs:${pid}`,
  meta: (key) => `meta:${key}`,
};

const META_KEY_ACTIVE = "activeProfileId";
const META_KEY_MIGRATED = "migratedFromLocalStorage";
const META_KEY_BACKUP = "backup";
const META_KEY_VAULT = "vault";
const META_KEY_THROTTLE = "vaultThrottle";

export { PROFILE_COLORS };

async function metaGet(key) {
  return kv.getJson(K.meta(key), undefined);
}
async function metaSet(key, value) {
  await kv.setJson(K.meta(key), value);
}

export async function getVaultMeta() {
  return metaGet(META_KEY_VAULT);
}
export async function setVaultMeta(value) {
  await metaSet(META_KEY_VAULT, value);
}
export async function clearVaultMeta() {
  await kv.remove(K.meta(META_KEY_VAULT));
}

/** Failed-unlock counter, persisted so restarting the app does not reset the delay. */
export async function getVaultThrottle() {
  return (await metaGet(META_KEY_THROTTLE)) || { failCount: 0, lockedUntil: 0 };
}
export async function setVaultThrottle(value) {
  await metaSet(META_KEY_THROTTLE, value);
}

function isSealed(row) {
  return !!(row && row.enc && typeof row.enc === "object" && row.enc.data && row.enc.iv);
}

function resolveKey(key) {
  if (key !== undefined) return key;
  return peekSessionKey();
}

async function seal(payload, key) {
  return encryptJson(key, payload);
}
async function openEnc(enc, key = getSessionKey()) {
  return decryptJson(key, enc);
}

// ----- (un)wrapping helpers -----

function plainProfile(plain) {
  return {
    id: plain.id,
    color: plain.color || PROFILE_COLORS[0],
    name: plain.name || "New profile",
    photo: plain.photo || "",
    gender: plain.gender || "",
    birthDate: plain.birthDate || "",
  };
}

async function wrapProfile(plain, key) {
  const k = resolveKey(key);
  const next = plainProfile(plain);
  if (!k) return next;
  const { id, color, ...rest } = next;
  return {
    id,
    color,
    enc: await seal({ name: rest.name, photo: rest.photo, gender: rest.gender, birthDate: rest.birthDate }, k),
  };
}
async function unwrapProfile(row, key) {
  if (!row) return null;
  if (!isSealed(row)) {
    return {
      id: row.id,
      color: row.color,
      name: row.name || "New profile",
      photo: row.photo || "",
      gender: row.gender || "",
      birthDate: row.birthDate || "",
    };
  }
  const payload = await openEnc(row.enc, key);
  return { id: row.id, color: row.color, ...payload };
}

function plainReading(plain) {
  return {
    id: plain.id,
    profileId: plain.profileId,
    taken: plain.taken,
    arm: plain.arm || "",
    notes: plain.notes || "",
    tags: Array.isArray(plain.tags) ? plain.tags : [],
    metrics: plain.metrics || {},
  };
}

async function wrapReading(plain, key) {
  const k = resolveKey(key);
  const next = plainReading(plain);
  if (!k) return next;
  const { id, profileId, taken, ...rest } = next;
  return {
    id,
    profileId,
    taken,
    enc: await seal({ arm: rest.arm, notes: rest.notes, tags: rest.tags, metrics: rest.metrics }, k),
  };
}
async function unwrapReading(row, key) {
  if (!row) return null;
  if (!isSealed(row)) {
    const { enc, ...rest } = row;
    return rest;
  }
  const payload = await openEnc(row.enc, key);
  return { id: row.id, profileId: row.profileId, taken: row.taken, ...payload };
}

function plainReminder(plain) {
  return {
    id: plain.id,
    profileId: plain.profileId,
    enabled: typeof plain.enabled === "boolean" ? plain.enabled : true,
    time: plain.time || "",
    label: plain.label || "",
  };
}

async function wrapReminder(plain, key) {
  const k = resolveKey(key);
  const next = plainReminder(plain);
  if (!k) return next;
  const { id, profileId, enabled, time, label } = next;
  return { id, profileId, enabled, enc: await seal({ time, label }, k) };
}
async function unwrapReminder(row, key) {
  if (!row) return null;
  if (!isSealed(row)) {
    const { enc, ...rest } = row;
    return rest;
  }
  const payload = await openEnc(row.enc, key);
  return {
    id: row.id,
    profileId: row.profileId,
    enabled: typeof row.enabled === "boolean" ? row.enabled : true,
    ...payload,
  };
}

function plainPrefs(plain) {
  return {
    profileId: plain.profileId,
    weightUnit: plain.weightUnit === "lb" ? "lb" : "kg",
  };
}

async function wrapPrefs(plain, key) {
  const k = resolveKey(key);
  const next = plainPrefs(plain);
  if (!k) return next;
  return { profileId: next.profileId, enc: await seal({ weightUnit: next.weightUnit }, k) };
}
async function unwrapPrefs(row, profileId, key) {
  if (!row) return { profileId, weightUnit: "kg" };
  if (!isSealed(row)) return { profileId, weightUnit: row.weightUnit || "kg" };
  const payload = await openEnc(row.enc, key);
  return { profileId, weightUnit: payload.weightUnit === "lb" ? "lb" : "kg" };
}

async function mapAll(rows, unwrap) {
  const out = [];
  for (const row of rows) out.push(await unwrap(row));
  return out;
}

// ----- raw list helpers -----

const profilesRaw = () => kv.getJson(K.profiles, []);
const readingsRaw = (pid) => kv.getJson(K.readings(pid), []);
const remindersRaw = (pid) => kv.getJson(K.reminders(pid), []);
const prefsRaw = (pid) => kv.getJson(K.prefs(pid), null);

async function readingKeys() {
  return kv.keys("readings:");
}
async function reminderKeys() {
  return kv.keys("reminders:");
}
async function prefsKeys() {
  return kv.keys("prefs:");
}

// ----- Profiles -----
export async function listProfiles() {
  return mapAll(await profilesRaw(), unwrapProfile);
}
export async function addProfile(name) {
  const rows = await profilesRaw();
  const color = PROFILE_COLORS[rows.length % PROFILE_COLORS.length];
  const plain = {
    id: uid(),
    name: String(name || "").trim() || "New profile",
    color,
    photo: "",
    gender: "",
    birthDate: "",
  };
  rows.push(await wrapProfile(plain));
  await kv.setJson(K.profiles, rows);
  await ensurePreferences(plain.id);
  return plain;
}
export async function renameProfile(id, name) {
  return updateProfile(id, { name });
}

export async function updateProfile(id, patch = {}) {
  const rows = await profilesRaw();
  const idx = rows.findIndex((r) => r.id === id);
  if (idx === -1) return null;
  const plain = await unwrapProfile(rows[idx]);
  if (typeof patch.name === "string") {
    const name = patch.name.trim();
    if (name) plain.name = name;
  }
  if ("gender" in patch) plain.gender = patch.gender || "";
  if ("birthDate" in patch) plain.birthDate = patch.birthDate || "";
  if ("photo" in patch) plain.photo = patch.photo || "";
  rows[idx] = await wrapProfile(plain);
  await kv.setJson(K.profiles, rows);
  return plain;
}
export async function deleteProfile(id) {
  const rows = await profilesRaw();
  await kv.setJson(K.profiles, rows.filter((r) => r.id !== id));
  await kv.removeMany([K.readings(id), K.reminders(id), K.prefs(id)]);
}

export async function getActiveProfileId() {
  return metaGet(META_KEY_ACTIVE);
}
export async function setActiveProfileId(id) {
  await metaSet(META_KEY_ACTIVE, id);
}

// ----- Preferences -----
export async function getPreferences(profileId) {
  return unwrapPrefs(await prefsRaw(profileId), profileId);
}
export async function setWeightUnit(profileId, unit) {
  if (unit !== "kg" && unit !== "lb") return;
  const current = await unwrapPrefs(await prefsRaw(profileId), profileId);
  current.weightUnit = unit;
  await kv.setJson(K.prefs(profileId), await wrapPrefs(current));
}
async function ensurePreferences(profileId) {
  const existing = await prefsRaw(profileId);
  if (!existing) {
    await kv.setJson(K.prefs(profileId), await wrapPrefs({ profileId, weightUnit: "kg" }));
  }
}

// ----- Readings -----
export async function listReadings(profileId) {
  return mapAll(await readingsRaw(profileId), unwrapReading);
}
export async function listAllReadings() {
  const out = [];
  for (const key of await readingKeys()) {
    const rows = await kv.getJson(key, []);
    out.push(...(await mapAll(rows, unwrapReading)));
  }
  return out;
}
export async function addReading(profileId, reading) {
  const plain = { id: uid(), profileId, ...reading };
  const rows = await readingsRaw(profileId);
  rows.push(await wrapReading(plain));
  await kv.setJson(K.readings(profileId), rows);
  return plain;
}
export async function addReadingsBulk(profileId, readings) {
  const plains = [];
  const rows = await readingsRaw(profileId);
  for (const r of readings) {
    const plain = { id: uid(), profileId, ...r };
    plains.push(plain);
    rows.push(await wrapReading(plain));
  }
  await kv.setJson(K.readings(profileId), rows);
  return plains;
}
export async function removeReading(id, profileId) {
  const keys = profileId ? [K.readings(profileId)] : await readingKeys();
  for (const key of keys) {
    const rows = await kv.getJson(key, []);
    const next = rows.filter((r) => r.id !== id);
    if (next.length !== rows.length) {
      await kv.setJson(key, next);
      return;
    }
  }
}
export async function clearReadings(profileId) {
  await kv.setJson(K.readings(profileId), []);
}

// ----- Reminders -----
export async function listReminders(profileId) {
  return mapAll(await remindersRaw(profileId), unwrapReminder);
}
export async function addReminder(profileId, reminder) {
  const plain = { id: uid(), profileId, enabled: true, ...reminder };
  const rows = await remindersRaw(profileId);
  rows.push(await wrapReminder(plain));
  await kv.setJson(K.reminders(profileId), rows);
  return plain;
}
export async function toggleReminder(id, profileId) {
  const keys = profileId ? [K.reminders(profileId)] : await reminderKeys();
  for (const key of keys) {
    const rows = await kv.getJson(key, []);
    const idx = rows.findIndex((r) => r.id === id);
    if (idx === -1) continue;
    const plain = await unwrapReminder(rows[idx]);
    plain.enabled = !plain.enabled;
    rows[idx] = await wrapReminder(plain);
    await kv.setJson(key, rows);
    return plain;
  }
  return null;
}
export async function removeReminder(id, profileId) {
  const keys = profileId ? [K.reminders(profileId)] : await reminderKeys();
  for (const key of keys) {
    const rows = await kv.getJson(key, []);
    const next = rows.filter((r) => r.id !== id);
    if (next.length !== rows.length) {
      await kv.setJson(key, next);
      return;
    }
  }
}

// ----- Backup config (stored in meta) -----
const DEFAULT_BACKUP = {
  enabled: false,
  fileName: null,
  lastBackupAt: 0,
  backedUpIds: [],
};

export async function getBackupConfig() {
  const value = await metaGet(META_KEY_BACKUP);
  const { handle, ...rest } = value || {};
  return { ...DEFAULT_BACKUP, ...rest };
}

export async function setBackupConfig(partial) {
  const cur = await getBackupConfig();
  const { handle, ...rest } = partial || {};
  const next = { ...cur, ...rest };
  await metaSet(META_KEY_BACKUP, next);
  return next;
}

// ----- Re-keying -----

async function rewriteAll(mapProfile, mapReading, mapReminder, mapPrefs) {
  const profiles = await profilesRaw();
  const nextProfiles = [];
  for (const row of profiles) nextProfiles.push(await mapProfile(row));
  await kv.setJson(K.profiles, nextProfiles);

  for (const key of await readingKeys()) {
    const rows = await kv.getJson(key, []);
    const next = [];
    for (const row of rows) next.push(await mapReading(row));
    await kv.setJson(key, next);
  }
  for (const key of await reminderKeys()) {
    const rows = await kv.getJson(key, []);
    const next = [];
    for (const row of rows) next.push(await mapReminder(row));
    await kv.setJson(key, next);
  }
  for (const key of await prefsKeys()) {
    const row = await kv.getJson(key, null);
    if (!row) continue;
    await kv.setJson(key, await mapPrefs(row));
  }
}

export async function resealAllRecords(oldKey, newKey) {
  await rewriteAll(
    async (row) => wrapProfile(await unwrapProfile(row, oldKey), newKey),
    async (row) => wrapReading(await unwrapReading(row, oldKey), newKey),
    async (row) => wrapReminder(await unwrapReminder(row, oldKey), newKey),
    async (row) => wrapPrefs(await unwrapPrefs(row, row.profileId, oldKey), newKey)
  );
}

/** Decrypt every record back to plaintext (vault is dropped by the caller). */
export async function unsealAllRecords(key) {
  await rewriteAll(
    async (row) => wrapProfile(await unwrapProfile(row, key), null),
    async (row) => wrapReading(await unwrapReading(row, key), null),
    async (row) => wrapReminder(await unwrapReminder(row, key), null),
    async (row) => wrapPrefs(await unwrapPrefs(row, row.profileId, key), null)
  );
}

/** Encrypt leftover plaintext records after a passcode is created. */
export async function sealLegacyRecords() {
  const key = getSessionKey();
  await rewriteAll(
    async (row) => (isSealed(row) ? row : wrapProfile(await unwrapProfile(row, key), key)),
    async (row) => (isSealed(row) ? row : wrapReading(await unwrapReading(row, key), key)),
    async (row) => (isSealed(row) ? row : wrapReminder(await unwrapReminder(row, key), key)),
    async (row) => (isSealed(row) ? row : wrapPrefs(await unwrapPrefs(row, row.profileId, key), key))
  );
}

export async function wipeUserData() {
  const toRemove = [
    K.profiles,
    ...(await readingKeys()),
    ...(await reminderKeys()),
    ...(await prefsKeys()),
    K.meta(META_KEY_VAULT),
    K.meta(META_KEY_THROTTLE),
    K.meta(META_KEY_ACTIVE),
    K.meta(META_KEY_BACKUP),
  ];
  await kv.removeMany(toRemove);
}

// ----- Bootstrap + one-time import of data from the previous app -----

/**
 * Write raw rows (possibly sealed) exactly as they were stored by the old app.
 * @param {{profiles:any[], readings:any[], reminders:any[], preferences:any[], meta:any[]}} data
 */
export async function importRawRows(data) {
  const profiles = data.profiles || [];
  await kv.setJson(K.profiles, profiles);

  const byProfile = (rows) => {
    const map = new Map();
    for (const r of rows || []) {
      if (!r?.profileId) continue;
      if (!map.has(r.profileId)) map.set(r.profileId, []);
      map.get(r.profileId).push(r);
    }
    return map;
  };
  for (const [pid, rows] of byProfile(data.readings)) await kv.setJson(K.readings(pid), rows);
  for (const [pid, rows] of byProfile(data.reminders)) await kv.setJson(K.reminders(pid), rows);
  for (const row of data.preferences || []) {
    if (row?.profileId) await kv.setJson(K.prefs(row.profileId), row);
  }
  for (const m of data.meta || []) {
    if (m?.key && m.key !== META_KEY_MIGRATED && m.key !== META_KEY_BACKUP) {
      await metaSet(m.key, m.value);
    }
  }
}

/** Open storage and import leftover data from the old app. Does not create profiles. */
export async function openAndMigrate() {
  const already = await metaGet(META_KEY_MIGRATED);
  if (already) return { migrated: false };
  let legacy = null;
  try {
    legacy = await readLegacyData();
  } catch (e) {
    // eslint-disable-next-line no-console
    console.warn("Legacy data import failed:", e);
  }
  if (legacy) await importRawRows(legacy);
  await metaSet(META_KEY_MIGRATED, true);
  return { migrated: !!legacy, profileCount: legacy?.profiles?.length || 0 };
}

export async function ensureDefaultProfile() {
  let profiles = await listProfiles();
  if (profiles.length === 0) {
    const first = await addProfile("Me");
    await setActiveProfileId(first.id);
    profiles = [first];
  }

  let activeId = await getActiveProfileId();
  if (!activeId || !profiles.find((p) => p.id === activeId)) {
    activeId = profiles[0].id;
    await setActiveProfileId(activeId);
  }

  return { activeProfileId: activeId, profiles };
}
