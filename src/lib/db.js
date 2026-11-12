// IndexedDB layer for BP Note. Wraps `idb` for a small, promise-based API.
//
// Object stores (when a passcode is turned on in Settings, sensitive fields
// live in `enc` via AES-GCM; otherwise records stay plaintext):
//   profiles     — { id, color, enc?: { name, photo, gender, birthDate } }
//   readings     — { id, profileId, taken, enc?: { arm, notes, tags, metrics } }
//   reminders    — { id, profileId, enabled, enc?: { time, label } }
//   preferences  — { profileId, enc?: { weightUnit } }
//   meta         — { key, value }  (activeProfileId, vault salt/verifier, backup)
//
// Indexes stay on plaintext ids / taken so queries still work.

import { openDB } from "idb";
import { uid } from "./bp.js";
import { decryptJson, encryptJson } from "./crypto.js";
import { getSessionKey, peekSessionKey } from "./session.js";

const DB_NAME = "bp-note";
const DB_VERSION = 1;

const META_KEY_ACTIVE = "activeProfileId";
const META_KEY_MIGRATED = "migratedFromLocalStorage";
const META_KEY_BACKUP = "backup";
const META_KEY_VAULT = "vault";

const PROFILE_COLORS = ["#4f6bff", "#10b981", "#f59e0b", "#ef4444", "#a855f7", "#06b6d4"];

let _dbPromise = null;

export function getDB() {
  if (!_dbPromise) {
    _dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("profiles")) {
          db.createObjectStore("profiles", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("readings")) {
          const s = db.createObjectStore("readings", { keyPath: "id" });
          s.createIndex("profileId", "profileId");
          s.createIndex("profileId_taken", ["profileId", "taken"]);
        }
        if (!db.objectStoreNames.contains("reminders")) {
          const s = db.createObjectStore("reminders", { keyPath: "id" });
          s.createIndex("profileId", "profileId");
        }
        if (!db.objectStoreNames.contains("preferences")) {
          db.createObjectStore("preferences", { keyPath: "profileId" });
        }
        if (!db.objectStoreNames.contains("meta")) {
          db.createObjectStore("meta", { keyPath: "key" });
        }
      },
    });
  }
  return _dbPromise;
}

async function metaGet(key) {
  const db = await getDB();
  const row = await db.get("meta", key);
  return row?.value;
}
async function metaSet(key, value) {
  const db = await getDB();
  await db.put("meta", { key, value });
}

export async function getVaultMeta() {
  return metaGet(META_KEY_VAULT);
}
export async function setVaultMeta(value) {
  await metaSet(META_KEY_VAULT, value);
}
export async function clearVaultMeta() {
  const db = await getDB();
  await db.delete("meta", META_KEY_VAULT);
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
    enc: await seal({
      name: rest.name,
      photo: rest.photo,
      gender: rest.gender,
      birthDate: rest.birthDate,
    }, k),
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
    enc: await seal({
      arm: rest.arm,
      notes: rest.notes,
      tags: rest.tags,
      metrics: rest.metrics,
    }, k),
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
  return {
    id,
    profileId,
    enabled,
    enc: await seal({ time, label }, k),
  };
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
  return {
    profileId: next.profileId,
    enc: await seal({ weightUnit: next.weightUnit }, k),
  };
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

// ----- Profiles -----
export async function listProfiles() {
  const db = await getDB();
  return mapAll(await db.getAll("profiles"), unwrapProfile);
}
export async function addProfile(name) {
  const db = await getDB();
  const profiles = await db.getAll("profiles");
  const color = PROFILE_COLORS[profiles.length % PROFILE_COLORS.length];
  const plain = {
    id: uid(),
    name: name.trim() || "New profile",
    color,
    photo: "",
    gender: "",
    birthDate: "",
  };
  await db.put("profiles", await wrapProfile(plain));
  await ensurePreferences(plain.id);
  return plain;
}
export async function renameProfile(id, name) {
  return updateProfile(id, { name });
}

export async function updateProfile(id, patch = {}) {
  const db = await getDB();
  const row = await db.get("profiles", id);
  if (!row) return null;
  const plain = await unwrapProfile(row);
  if (typeof patch.name === "string") {
    const name = patch.name.trim();
    if (name) plain.name = name;
  }
  if ("gender" in patch) plain.gender = patch.gender || "";
  if ("birthDate" in patch) plain.birthDate = patch.birthDate || "";
  if ("photo" in patch) plain.photo = patch.photo || "";
  await db.put("profiles", await wrapProfile(plain));
  return plain;
}
export async function deleteProfile(id) {
  const db = await getDB();
  const tx = db.transaction(
    ["profiles", "readings", "reminders", "preferences"],
    "readwrite"
  );
  const rIdx = tx.objectStore("readings").index("profileId");
  for await (const cursor of rIdx.iterate(id)) {
    await cursor.delete();
  }
  const remIdx = tx.objectStore("reminders").index("profileId");
  for await (const cursor of remIdx.iterate(id)) {
    await cursor.delete();
  }
  await tx.objectStore("preferences").delete(id);
  await tx.objectStore("profiles").delete(id);
  await tx.done;
}

export async function getActiveProfileId() {
  return metaGet(META_KEY_ACTIVE);
}
export async function setActiveProfileId(id) {
  await metaSet(META_KEY_ACTIVE, id);
}

// ----- Preferences -----
export async function getPreferences(profileId) {
  const db = await getDB();
  const row = await db.get("preferences", profileId);
  return unwrapPrefs(row, profileId);
}
export async function setWeightUnit(profileId, unit) {
  if (unit !== "kg" && unit !== "lb") return;
  const db = await getDB();
  const current = await unwrapPrefs(await db.get("preferences", profileId), profileId);
  current.weightUnit = unit;
  await db.put("preferences", await wrapPrefs(current));
}
async function ensurePreferences(profileId) {
  const db = await getDB();
  const existing = await db.get("preferences", profileId);
  if (!existing) {
    await db.put("preferences", await wrapPrefs({ profileId, weightUnit: "kg" }));
  }
}

// ----- Readings -----
export async function listReadings(profileId) {
  const db = await getDB();
  return mapAll(await db.getAllFromIndex("readings", "profileId", profileId), unwrapReading);
}
export async function listAllReadings() {
  const db = await getDB();
  return mapAll(await db.getAll("readings"), unwrapReading);
}
export async function addReading(profileId, reading) {
  const db = await getDB();
  const plain = { id: uid(), profileId, ...reading };
  await db.put("readings", await wrapReading(plain));
  return plain;
}
export async function addReadingsBulk(profileId, readings) {
  const plains = [];
  const wrapped = [];
  for (const r of readings) {
    const plain = { id: uid(), profileId, ...r };
    plains.push(plain);
    wrapped.push(await wrapReading(plain));
  }
  const db = await getDB();
  const tx = db.transaction("readings", "readwrite");
  for (const row of wrapped) await tx.store.put(row);
  await tx.done;
  return plains;
}
export async function removeReading(id) {
  const db = await getDB();
  await db.delete("readings", id);
}
export async function clearReadings(profileId) {
  const db = await getDB();
  const tx = db.transaction("readings", "readwrite");
  const idx = tx.store.index("profileId");
  for await (const cursor of idx.iterate(profileId)) {
    await cursor.delete();
  }
  await tx.done;
}

// ----- Reminders -----
export async function listReminders(profileId) {
  const db = await getDB();
  return mapAll(await db.getAllFromIndex("reminders", "profileId", profileId), unwrapReminder);
}
export async function addReminder(profileId, reminder) {
  const db = await getDB();
  const plain = { id: uid(), profileId, enabled: true, ...reminder };
  await db.put("reminders", await wrapReminder(plain));
  return plain;
}
export async function toggleReminder(id) {
  const db = await getDB();
  const row = await db.get("reminders", id);
  if (!row) return;
  const plain = await unwrapReminder(row);
  plain.enabled = !plain.enabled;
  await db.put("reminders", await wrapReminder(plain));
  return plain;
}
export async function removeReminder(id) {
  const db = await getDB();
  await db.delete("reminders", id);
}

// ----- Backup config (stored in meta) -----
const DEFAULT_BACKUP = {
  enabled: false,
  handle: null,
  fileName: null,
  lastBackupAt: 0,
  backedUpIds: [],
};

export async function getBackupConfig() {
  const value = await metaGet(META_KEY_BACKUP);
  return { ...DEFAULT_BACKUP, ...(value || {}) };
}

export async function setBackupConfig(partial) {
  const cur = await getBackupConfig();
  const next = { ...cur, ...partial };
  await metaSet(META_KEY_BACKUP, next);
  return next;
}

export async function resealAllRecords(oldKey, newKey) {
  const db = await getDB();
  const [profiles, readings, reminders, prefs] = await Promise.all([
    db.getAll("profiles"),
    db.getAll("readings"),
    db.getAll("reminders"),
    db.getAll("preferences"),
  ]);
  const nextProfiles = [];
  for (const row of profiles) {
    nextProfiles.push(await wrapProfile(await unwrapProfile(row, oldKey), newKey));
  }
  const nextReadings = [];
  for (const row of readings) {
    nextReadings.push(await wrapReading(await unwrapReading(row, oldKey), newKey));
  }
  const nextReminders = [];
  for (const row of reminders) {
    nextReminders.push(await wrapReminder(await unwrapReminder(row, oldKey), newKey));
  }
  const nextPrefs = [];
  for (const row of prefs) {
    nextPrefs.push(await wrapPrefs(await unwrapPrefs(row, row.profileId, oldKey), newKey));
  }
  const tx = db.transaction(
    ["profiles", "readings", "reminders", "preferences"],
    "readwrite"
  );
  for (const row of nextProfiles) await tx.objectStore("profiles").put(row);
  for (const row of nextReadings) await tx.objectStore("readings").put(row);
  for (const row of nextReminders) await tx.objectStore("reminders").put(row);
  for (const row of nextPrefs) await tx.objectStore("preferences").put(row);
  await tx.done;
}

/** Decrypt every record back to plaintext and drop the vault. */
export async function unsealAllRecords(key) {
  const db = await getDB();
  const [profiles, readings, reminders, prefs] = await Promise.all([
    db.getAll("profiles"),
    db.getAll("readings"),
    db.getAll("reminders"),
    db.getAll("preferences"),
  ]);
  const nextProfiles = [];
  for (const row of profiles) {
    nextProfiles.push(await wrapProfile(await unwrapProfile(row, key), null));
  }
  const nextReadings = [];
  for (const row of readings) {
    nextReadings.push(await wrapReading(await unwrapReading(row, key), null));
  }
  const nextReminders = [];
  for (const row of reminders) {
    nextReminders.push(await wrapReminder(await unwrapReminder(row, key), null));
  }
  const nextPrefs = [];
  for (const row of prefs) {
    nextPrefs.push(await wrapPrefs(await unwrapPrefs(row, row.profileId, key), null));
  }
  const tx = db.transaction(
    ["profiles", "readings", "reminders", "preferences"],
    "readwrite"
  );
  for (const row of nextProfiles) await tx.objectStore("profiles").put(row);
  for (const row of nextReadings) await tx.objectStore("readings").put(row);
  for (const row of nextReminders) await tx.objectStore("reminders").put(row);
  for (const row of nextPrefs) await tx.objectStore("preferences").put(row);
  await tx.done;
}

/** Encrypt leftover plaintext records after a passcode is created. */
export async function sealLegacyRecords() {
  const key = getSessionKey();
  const db = await getDB();
  const [profiles, readings, reminders, prefs] = await Promise.all([
    db.getAll("profiles"),
    db.getAll("readings"),
    db.getAll("reminders"),
    db.getAll("preferences"),
  ]);
  const nextProfiles = [];
  for (const row of profiles) {
    if (isSealed(row)) continue;
    nextProfiles.push(await wrapProfile(await unwrapProfile(row, key), key));
  }
  const nextReadings = [];
  for (const row of readings) {
    if (isSealed(row)) continue;
    nextReadings.push(await wrapReading(await unwrapReading(row, key), key));
  }
  const nextReminders = [];
  for (const row of reminders) {
    if (isSealed(row)) continue;
    nextReminders.push(await wrapReminder(await unwrapReminder(row, key), key));
  }
  const nextPrefs = [];
  for (const row of prefs) {
    if (isSealed(row)) continue;
    nextPrefs.push(await wrapPrefs(await unwrapPrefs(row, row.profileId, key), key));
  }
  if (
    nextProfiles.length + nextReadings.length + nextReminders.length + nextPrefs.length === 0
  ) return;
  const tx = db.transaction(
    ["profiles", "readings", "reminders", "preferences"],
    "readwrite"
  );
  for (const row of nextProfiles) await tx.objectStore("profiles").put(row);
  for (const row of nextReadings) await tx.objectStore("readings").put(row);
  for (const row of nextReminders) await tx.objectStore("reminders").put(row);
  for (const row of nextPrefs) await tx.objectStore("preferences").put(row);
  await tx.done;
}

export async function wipeUserData() {
  const db = await getDB();
  const tx = db.transaction(
    ["profiles", "readings", "reminders", "preferences", "meta"],
    "readwrite"
  );
  await tx.objectStore("profiles").clear();
  await tx.objectStore("readings").clear();
  await tx.objectStore("reminders").clear();
  await tx.objectStore("preferences").clear();
  await tx.objectStore("meta").delete(META_KEY_VAULT);
  await tx.objectStore("meta").delete(META_KEY_ACTIVE);
  await tx.objectStore("meta").delete(META_KEY_BACKUP);
  await tx.done;
}

// ----- Initial bootstrap + one-time migration from localStorage -----

const V3_KEY = "bp-note:v3";
const V2_KEY = "bp-note:v2";
const V1_KEY = "bp-note:v1";

function upgradeReading(r) {
  if (r && r.metrics) {
    return { tags: [], ...r, tags: Array.isArray(r.tags) ? r.tags : [] };
  }
  const metrics = {};
  if (Number.isFinite(r?.systolic) && Number.isFinite(r?.diastolic)) {
    metrics.bp = { systolic: r.systolic, diastolic: r.diastolic };
  }
  if (Number.isFinite(r?.pulse)) metrics.pulse = r.pulse;
  return {
    id: r.id ?? uid(),
    taken: r.taken,
    arm: r.arm || "",
    notes: r.notes || "",
    tags: Array.isArray(r?.tags) ? r.tags : [],
    metrics,
  };
}

function readLegacyStore() {
  const parse = (key) => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  };

  const v3 = parse(V3_KEY);
  if (v3 && Array.isArray(v3.profiles) && v3.profiles.length) {
    return v3;
  }

  const v2 = parse(V2_KEY);
  if (v2 && Array.isArray(v2.profiles) && v2.profiles.length) {
    const data = {};
    for (const p of v2.profiles) {
      const pd = v2.data?.[p.id] || {};
      data[p.id] = {
        readings: (pd.readings || []).map(upgradeReading),
        reminders: pd.reminders || [],
        preferences: { weightUnit: "kg", ...(pd.preferences || {}) },
      };
    }
    return {
      profiles: v2.profiles,
      activeProfileId: v2.activeProfileId || v2.profiles[0].id,
      data,
    };
  }

  const v1 = parse(V1_KEY);
  if (Array.isArray(v1)) {
    const defaultId = uid();
    return {
      profiles: [{ id: defaultId, name: "Me", color: PROFILE_COLORS[0] }],
      activeProfileId: defaultId,
      data: {
        [defaultId]: {
          readings: v1.map(upgradeReading),
          reminders: [],
          preferences: { weightUnit: "kg" },
        },
      },
    };
  }

  return null;
}

async function migrateFromLocalStorageIfNeeded() {
  const already = await metaGet(META_KEY_MIGRATED);
  if (already) return { migrated: false };

  const legacy = readLegacyStore();
  if (!legacy) {
    await metaSet(META_KEY_MIGRATED, true);
    return { migrated: false };
  }

  const db = await getDB();
  const tx = db.transaction(
    ["profiles", "readings", "reminders", "preferences", "meta"],
    "readwrite"
  );

  for (const p of legacy.profiles) {
    await tx.objectStore("profiles").put({ id: p.id, name: p.name, color: p.color });
    const pd = legacy.data?.[p.id] || {};
    const prefs = { profileId: p.id, weightUnit: pd.preferences?.weightUnit || "kg" };
    await tx.objectStore("preferences").put(prefs);
    for (const r of pd.readings || []) {
      const row = { ...upgradeReading(r), profileId: p.id };
      if (!row.id) row.id = uid();
      await tx.objectStore("readings").put(row);
    }
    for (const rem of pd.reminders || []) {
      const row = { id: rem.id || uid(), profileId: p.id, ...rem };
      if (typeof row.enabled !== "boolean") row.enabled = true;
      await tx.objectStore("reminders").put(row);
    }
  }

  await tx.objectStore("meta").put({ key: META_KEY_ACTIVE, value: legacy.activeProfileId });
  await tx.objectStore("meta").put({ key: META_KEY_MIGRATED, value: true });
  await tx.done;

  return { migrated: true, profileCount: legacy.profiles.length };
}

/** Open the DB and import any leftover localStorage data. Does not create profiles. */
export async function openAndMigrate() {
  await getDB();
  return migrateFromLocalStorageIfNeeded();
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

/** @deprecated Use openAndMigrate + ensureDefaultProfile after unlock. */
export async function bootstrap() {
  await openAndMigrate();
  return ensureDefaultProfile();
}
