// Tiny JSON document store on top of the platform key-value backend.
// Everything the app persists (profiles, readings, reminders, prefs, meta)
// goes through here, so swapping storage engines is a one-file change.

import * as defaultBackend from "./kvStore";

let backend = defaultBackend;

/** Test hook: swap the backend (e.g. for an in-memory store). */
export function __setBackend(b) {
  backend = b || defaultBackend;
}

export async function getJson(key, fallback = null) {
  const raw = await backend.getItem(key);
  if (raw == null) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export async function setJson(key, value) {
  await backend.setItem(key, JSON.stringify(value));
}

export async function remove(key) {
  await backend.removeItem(key);
}

export async function keys(prefix = "") {
  const all = await backend.getAllKeys();
  return prefix ? all.filter((k) => k.startsWith(prefix)) : all;
}

export async function removeMany(keyList) {
  await backend.multiRemove(keyList);
}

export async function getString(key) {
  return backend.getItem(key);
}

export async function setString(key, value) {
  await backend.setItem(key, String(value));
}

/** In-memory backend for tests. */
export function memoryBackend() {
  const map = new Map();
  return {
    async getItem(k) { return map.has(k) ? map.get(k) : null; },
    async setItem(k, v) { map.set(k, String(v)); },
    async removeItem(k) { map.delete(k); },
    async getAllKeys() { return [...map.keys()]; },
    async multiRemove(ks) { for (const k of ks) map.delete(k); },
  };
}

/** Raw (non-JSON) accessors; the web backend keeps structured-clone values like file handles. */
export async function getRaw(key) {
  return backend.getItem(key);
}
export async function setRaw(key, value) {
  await backend.setItem(key, value);
}
