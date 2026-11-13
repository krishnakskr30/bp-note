// Web only: pull data left behind by the previous versions of BP Note.
//   1. IndexedDB database "bp-note" (React + Vite app, object stores
//      profiles/readings/reminders/preferences/meta) — rows are copied verbatim,
//      including encrypted `enc` payloads and the vault meta, so a passcode set
//      in the old app keeps working.
//   2. Even older localStorage snapshots (bp-note:v1 / v2 / v3).
//
// The native counterpart (legacyMigration.native.js) is a no-op.

import { openDB, deleteDB } from "idb";
import { uid } from "./bp.js";
import { PROFILE_COLORS } from "./db.js";

const OLD_DB = "bp-note";
const STORES = ["profiles", "readings", "reminders", "preferences", "meta"];

async function oldDbExists() {
  if (typeof indexedDB === "undefined") return false;
  if (typeof indexedDB.databases === "function") {
    try {
      const list = await indexedDB.databases();
      return list.some((d) => d.name === OLD_DB);
    } catch {}
  }
  return null; // unknown — probe by opening
}

async function readOldIndexedDb() {
  const exists = await oldDbExists();
  if (exists === false) return null;
  let db;
  try {
    db = await openDB(OLD_DB);
  } catch {
    return null;
  }
  try {
    if (!db.objectStoreNames.contains("profiles")) {
      db.close();
      if (exists === null) {
        // We created an empty DB by probing; remove it again.
        try { await deleteDB(OLD_DB); } catch {}
      }
      return null;
    }
    const out = {};
    for (const s of STORES) {
      out[s] = db.objectStoreNames.contains(s) ? await db.getAll(s) : [];
    }
    db.close();
    if (!out.profiles.length && !out.readings.length) return null;
    return out;
  } catch {
    try { db.close(); } catch {}
    return null;
  }
}

// ----- localStorage v1 / v2 / v3 -----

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

function readLegacyLocalStorage() {
  if (typeof localStorage === "undefined") return null;
  const parse = (key) => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  };

  let snap = null;
  const v3 = parse(V3_KEY);
  if (v3 && Array.isArray(v3.profiles) && v3.profiles.length) snap = v3;

  if (!snap) {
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
      snap = { profiles: v2.profiles, activeProfileId: v2.activeProfileId || v2.profiles[0].id, data };
    }
  }

  if (!snap) {
    const v1 = parse(V1_KEY);
    if (Array.isArray(v1)) {
      const defaultId = uid();
      snap = {
        profiles: [{ id: defaultId, name: "Me", color: PROFILE_COLORS[0] }],
        activeProfileId: defaultId,
        data: { [defaultId]: { readings: v1.map(upgradeReading), reminders: [], preferences: { weightUnit: "kg" } } },
      };
    }
  }
  if (!snap) return null;

  const out = { profiles: [], readings: [], reminders: [], preferences: [], meta: [] };
  for (const p of snap.profiles) {
    out.profiles.push({ id: p.id, name: p.name, color: p.color });
    const pd = snap.data?.[p.id] || {};
    out.preferences.push({ profileId: p.id, weightUnit: pd.preferences?.weightUnit || "kg" });
    for (const r of pd.readings || []) {
      const row = { ...upgradeReading(r), profileId: p.id };
      if (!row.id) row.id = uid();
      out.readings.push(row);
    }
    for (const rem of pd.reminders || []) {
      const row = { id: rem.id || uid(), profileId: p.id, ...rem };
      if (typeof row.enabled !== "boolean") row.enabled = true;
      out.reminders.push(row);
    }
  }
  out.meta.push({ key: "activeProfileId", value: snap.activeProfileId });
  return out;
}

/** @returns {Promise<null|{profiles:any[], readings:any[], reminders:any[], preferences:any[], meta:any[]}>} */
export async function readLegacyData() {
  const fromIdb = await readOldIndexedDb();
  if (fromIdb) return fromIdb;
  return readLegacyLocalStorage();
}
