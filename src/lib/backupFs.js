// Web backup primitives: File System Access API (Chrome/Edge/Opera) or a
// plain CSV download elsewhere. Native lives in backupFs.native.js.

import * as kv from "./kv";
import { downloadBytes } from "./fileio";

const HANDLE_KEY = "meta:backupHandle"; // stored raw (structured clone), not JSON

export const DEFAULT_FILE = "bp-note-backup.csv";

export function isFileSystemAccessSupported() {
  return typeof window !== "undefined" && typeof window.showSaveFilePicker === "function";
}

export function getBackupMode() {
  return isFileSystemAccessSupported() ? "fsa" : "download";
}

export async function getHandle() {
  try {
    const h = await kv.getRaw(HANDLE_KEY);
    return h && typeof h.getFile === "function" ? h : null;
  } catch { return null; }
}

export async function setHandle(handle) {
  if (handle) await kv.setRaw(HANDLE_KEY, handle);
  else await kv.remove(HANDLE_KEY);
}

export async function queryPermission(handle) {
  if (!handle || typeof handle.queryPermission !== "function") return "no-handle";
  try { return await handle.queryPermission({ mode: "readwrite" }); } catch { return "error"; }
}

export async function requestPermission(handle) {
  if (!handle || typeof handle.requestPermission !== "function") return "denied";
  try { return await handle.requestPermission({ mode: "readwrite" }); } catch { return "denied"; }
}

/** Ask the user to pick/create the backup CSV. Returns the handle or null if cancelled. */
export async function pickBackupFile() {
  try {
    const handle = await window.showSaveFilePicker({
      suggestedName: DEFAULT_FILE,
      types: [{ description: "CSV file", accept: { "text/csv": [".csv"] } }],
    });
    await setHandle(handle);
    return handle;
  } catch (e) {
    if (e && (e.name === "AbortError" || e.code === 20)) return null;
    throw e;
  }
}

/** Append text to the picked file. Returns true if the file was empty before. */
export async function appendToBackupFile(handle, buildText) {
  const file = await handle.getFile();
  const text = buildText(file.size === 0);
  const writable = await handle.createWritable({ keepExistingData: true });
  try {
    await writable.seek(file.size);
    await writable.write(text);
  } finally {
    await writable.close();
  }
}

export function downloadCsv(text, filename) {
  downloadBytes({ bytes: new TextEncoder().encode(text), filename, mimeType: "text/csv;charset=utf-8" });
}

// Native-only operations are not available on the web.
export async function readNativeBackup() { return ""; }
export async function writeNativeBackup() {}
export async function shareNativeBackup() { return { ok: false, reason: "not-native" }; }
