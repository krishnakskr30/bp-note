// iOS/Android backup primitives: Documents/bp-note-backup.csv + share sheet.

import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

export const DEFAULT_FILE = "bp-note-backup.csv";

export function isFileSystemAccessSupported() { return false; }
export function getBackupMode() { return "native"; }

export async function getHandle() { return null; }
export async function setHandle() {}
export async function queryPermission() { return "granted"; }
export async function requestPermission() { return "granted"; }
export async function pickBackupFile() { return null; }
export async function appendToBackupFile() {}
export function downloadCsv() {}

function backupFile() {
  return new File(Paths.document, DEFAULT_FILE);
}

export async function readNativeBackup() {
  const f = backupFile();
  if (!f.exists) return "";
  try { return await f.text(); } catch { return ""; }
}

export async function writeNativeBackup(text) {
  const f = backupFile();
  if (!f.exists) f.create();
  await f.write(text);
}

export async function shareNativeBackup() {
  const f = backupFile();
  if (!f.exists) return { ok: false, reason: "missing" };
  try {
    await Sharing.shareAsync(f.uri, {
      mimeType: "text/csv",
      UTI: "public.comma-separated-values-text",
      dialogTitle: "Save backup CSV",
    });
    return { ok: true };
  } catch (e) {
    if (e && /cancel/i.test(String(e.message || ""))) return { ok: false, reason: "cancelled" };
    return { ok: false, reason: e.message || "error" };
  }
}
