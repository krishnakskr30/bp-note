// Key-value backend for iOS/Android: SQLite-backed store shipped with expo-sqlite.
// Same surface as `kvStore.js` (web).

import Storage from "expo-sqlite/kv-store";

export async function getItem(key) {
  const v = await Storage.getItemAsync(key);
  return v == null ? null : v;
}

export async function setItem(key, value) {
  await Storage.setItemAsync(key, value);
}

export async function removeItem(key) {
  await Storage.removeItemAsync(key);
}

export async function getAllKeys() {
  return Storage.getAllKeysAsync();
}

export async function multiRemove(keys) {
  if (!keys.length) return;
  await Storage.multiRemove(keys);
}
