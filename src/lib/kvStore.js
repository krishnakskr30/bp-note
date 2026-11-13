// Key-value backend for the web (and Node tests). Uses IndexedDB through `idb`
// so storage is not capped at the 5 MB localStorage limit.
//
// Metro picks `kvStore.native.js` on iOS/Android and this file on web.

import { openDB } from "idb";

const DB_NAME = "bp-note-kv";
const STORE = "kv";

let _db = null;
function db() {
  if (!_db) {
    _db = openDB(DB_NAME, 1, {
      upgrade(d) {
        if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE);
      },
    });
  }
  return _db;
}

export async function getItem(key) {
  const v = await (await db()).get(STORE, key);
  return v === undefined ? null : v;
}

export async function setItem(key, value) {
  await (await db()).put(STORE, value, key);
}

export async function removeItem(key) {
  await (await db()).delete(STORE, key);
}

export async function getAllKeys() {
  return (await db()).getAllKeys(STORE);
}

export async function multiRemove(keys) {
  const d = await db();
  const tx = d.transaction(STORE, "readwrite");
  for (const k of keys) await tx.store.delete(k);
  await tx.done;
}
