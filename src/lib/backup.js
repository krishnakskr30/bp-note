// Daily auto-backup that appends new readings to a local CSV.
//
// - Native (Capacitor): writes Documents/bp-note-backup.csv and can Share a copy.
// - Web with File System Access: appends to a user-picked file (Chrome/Edge).
// - Other browsers: Sync now downloads a full CSV.

import * as db from "./db.js";
import { CSV_HEADER, readingToCsvRow, readingsToCsv } from "./csv.js";
import { isNative } from "./platform.js";
import { downloadBlob } from "./share.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const NATIVE_FILE = "bp-note-backup.csv";

export function isFileSystemAccessSupported() {
  return (
    typeof window !== "undefined" &&
    typeof window.showSaveFilePicker === "function"
  );
}

export function getBackupMode() {
  if (isNative()) return "native";
  if (isFileSystemAccessSupported()) return "fsa";
  return "download";
}

async function queryPermission(handle) {
  if (!handle || typeof handle.queryPermission !== "function") return "no-handle";
  try {
    return await handle.queryPermission({ mode: "readwrite" });
  } catch { return "error"; }
}

async function requestPermission(handle) {
  if (!handle || typeof handle.requestPermission !== "function") return "denied";
  try {
    return await handle.requestPermission({ mode: "readwrite" });
  } catch { return "denied"; }
}

function nextDue(lastBackupAt) {
  return (lastBackupAt || 0) + DAY_MS;
}

export async function getBackupStatus() {
  const cfg = await db.getBackupConfig();
  const mode = getBackupMode();
  const perm = cfg.handle ? await queryPermission(cfg.handle) : "no-handle";
  const last = cfg.lastBackupAt || 0;
  return {
    mode,
    supported: true,
    enabled: mode === "native" ? cfg.enabled !== false : !!cfg.enabled,
    hasHandle: mode === "native" || mode === "download" || !!cfg.handle,
    fileName: cfg.fileName || (mode === "native" ? NATIVE_FILE : null),
    lastBackupAt: last,
    nextDueAt: last ? nextDue(last) : 0,
    permissionState: mode === "fsa" ? perm : "granted",
    backedUpCount: (cfg.backedUpIds || []).length,
    isDue: !last || Date.now() >= nextDue(last),
  };
}

export async function configureBackup() {
  if (getBackupMode() === "native") {
    return db.setBackupConfig({
      enabled: true,
      fileName: NATIVE_FILE,
      handle: null,
    });
  }
  if (!isFileSystemAccessSupported()) return null;
  try {
    const handle = await window.showSaveFilePicker({
      suggestedName: NATIVE_FILE,
      types: [{ description: "CSV file", accept: { "text/csv": [".csv"] } }],
    });
    return await db.setBackupConfig({
      handle,
      fileName: handle.name,
      enabled: true,
      lastBackupAt: 0,
      backedUpIds: [],
    });
  } catch (e) {
    if (e && (e.name === "AbortError" || e.code === 20)) return null;
    throw e;
  }
}

export async function pauseBackup()  { return db.setBackupConfig({ enabled: false }); }
export async function resumeBackup() { return db.setBackupConfig({ enabled: true }); }

export async function disconnectBackup() {
  return db.setBackupConfig({
    enabled: false,
    handle: null,
    fileName: getBackupMode() === "native" ? NATIVE_FILE : null,
    lastBackupAt: 0,
    backedUpIds: [],
  });
}

async function collectNewRows(cfg) {
  const [allReadings, allProfiles] = await Promise.all([
    db.listAllReadings(),
    db.listProfiles(),
  ]);
  const nameById = Object.fromEntries(allProfiles.map((p) => [p.id, p.name]));
  const backedUp = new Set(cfg.backedUpIds || []);
  const newOnes = allReadings
    .filter((r) => !backedUp.has(r.id))
    .sort((a, b) => new Date(a.taken) - new Date(b.taken));
  return { newOnes, nameById, allReadings };
}

async function writeNativeAppend(cfg) {
  const { Filesystem, Directory, Encoding } = await import("@capacitor/filesystem");
  const { newOnes, nameById } = await collectNewRows(cfg);

  if (newOnes.length === 0) {
    await db.setBackupConfig({
      lastBackupAt: Date.now(),
      enabled: true,
      fileName: NATIVE_FILE,
    });
    return { ok: true, wrote: 0, reason: "no-new-data" };
  }

  let existing = "";
  try {
    const read = await Filesystem.readFile({
      path: NATIVE_FILE,
      directory: Directory.Documents,
      encoding: Encoding.UTF8,
    });
    existing = typeof read.data === "string" ? read.data : "";
  } catch {
    existing = "";
  }

  const parts = [];
  if (!existing.trim()) parts.push(CSV_HEADER);
  for (const r of newOnes) {
    parts.push(readingToCsvRow(r, nameById[r.profileId] || ""));
  }
  const chunk = parts.join("\n") + "\n";
  const next = existing
    ? (existing.endsWith("\n") ? existing : existing + "\n") + chunk
    : chunk;

  await Filesystem.writeFile({
    path: NATIVE_FILE,
    data: next,
    directory: Directory.Documents,
    encoding: Encoding.UTF8,
  });

  await db.setBackupConfig({
    enabled: true,
    fileName: NATIVE_FILE,
    lastBackupAt: Date.now(),
    backedUpIds: [...(cfg.backedUpIds || []), ...newOnes.map((r) => r.id)],
  });
  return { ok: true, wrote: newOnes.length, reason: "written" };
}

async function writeFsaAppend(cfg) {
  const { newOnes, nameById } = await collectNewRows(cfg);
  if (newOnes.length === 0) {
    await db.setBackupConfig({ lastBackupAt: Date.now() });
    return { ok: true, wrote: 0, reason: "no-new-data" };
  }

  const file = await cfg.handle.getFile();
  const parts = [];
  if (file.size === 0) parts.push(CSV_HEADER);
  for (const r of newOnes) {
    parts.push(readingToCsvRow(r, nameById[r.profileId] || ""));
  }
  const text = parts.join("\n") + "\n";

  const writable = await cfg.handle.createWritable({ keepExistingData: true });
  try {
    await writable.seek(file.size);
    await writable.write(text);
  } finally {
    await writable.close();
  }

  await db.setBackupConfig({
    lastBackupAt: Date.now(),
    backedUpIds: [...(cfg.backedUpIds || []), ...newOnes.map((r) => r.id)],
  });
  return { ok: true, wrote: newOnes.length, reason: "written" };
}

async function writeDownloadCopy() {
  const [allReadings, allProfiles] = await Promise.all([
    db.listAllReadings(),
    db.listProfiles(),
  ]);
  const namesById = Object.fromEntries(allProfiles.map((p) => [p.id, p.name]));
  const csv = readingsToCsv(allReadings, namesById, { includeHeader: true });
  const stamp = new Date().toISOString().slice(0, 10);
  downloadBlob({
    blob: new Blob([csv], { type: "text/csv;charset=utf-8" }),
    filename: `bp-note-backup-${stamp}.csv`,
  });
  await db.setBackupConfig({
    lastBackupAt: Date.now(),
    fileName: `bp-note-backup-${stamp}.csv`,
    enabled: true,
    backedUpIds: allReadings.map((r) => r.id),
  });
  return { ok: true, wrote: allReadings.length, reason: "downloaded" };
}

export async function runBackupNow() {
  const mode = getBackupMode();
  const cfg = await db.getBackupConfig();
  if (mode === "native") return writeNativeAppend(cfg);
  if (mode === "download") return writeDownloadCopy();
  if (!cfg.handle) return { ok: false, wrote: 0, reason: "no-handle" };
  let perm = await queryPermission(cfg.handle);
  if (perm !== "granted") {
    perm = await requestPermission(cfg.handle);
    if (perm !== "granted") return { ok: false, wrote: 0, reason: "permission-denied" };
  }
  return writeFsaAppend(cfg);
}

export async function runBackupIfDue({ force = false } = {}) {
  try {
    const mode = getBackupMode();
    const cfg = await db.getBackupConfig();
    const enabled = mode === "native" ? cfg.enabled !== false && !!cfg.lastBackupAt : !!cfg.enabled;
    if (!enabled && !force) return { ok: false, wrote: 0, reason: "disabled" };
    if (mode === "fsa" && !cfg.handle) return { ok: false, wrote: 0, reason: "no-handle" };
    if (!force) {
      if (Date.now() < nextDue(cfg.lastBackupAt || 0) && cfg.lastBackupAt) {
        return { ok: false, wrote: 0, reason: "not-due" };
      }
    }
    if (mode === "native") {
      if (!cfg.lastBackupAt && !force) return { ok: false, wrote: 0, reason: "disabled" };
      return writeNativeAppend(cfg);
    }
    if (mode === "download") return { ok: false, wrote: 0, reason: "manual-only" };
    const perm = await queryPermission(cfg.handle);
    if (perm !== "granted") return { ok: false, wrote: 0, reason: "permission-required" };
    return writeFsaAppend(cfg);
  } catch (e) {
    // eslint-disable-next-line no-console
    console.warn("Auto-backup failed:", e);
    return { ok: false, wrote: 0, reason: "error" };
  }
}

export async function shareBackupFile() {
  if (!isNative()) return { ok: false, reason: "not-native" };
  const { Filesystem, Directory } = await import("@capacitor/filesystem");
  const { Share } = await import("@capacitor/share");
  try {
    const { uri } = await Filesystem.getUri({
      path: NATIVE_FILE,
      directory: Directory.Documents,
    });
    await Share.share({
      title: "BP Note backup",
      url: uri,
      dialogTitle: "Save backup CSV",
    });
    return { ok: true };
  } catch (e) {
    if (e && (e.name === "AbortError" || String(e.message || "").includes("Share canceled"))) {
      return { ok: false, reason: "cancelled" };
    }
    return { ok: false, reason: e.message || "error" };
  }
}
