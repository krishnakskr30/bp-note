// Daily auto-backup that appends new readings to a local CSV.
//
// - iOS/Android: Documents/bp-note-backup.csv, plus "Share a copy".
// - Web with File System Access: appends to a user-picked file (Chrome/Edge).
// - Other browsers: "Sync now" downloads a full CSV.

import * as db from "./db.js";
import { CSV_HEADER, readingToCsvRow, readingsToCsv } from "./csv.js";
import * as fs from "./backupFs";

const DAY_MS = 24 * 60 * 60 * 1000;

export const getBackupMode = fs.getBackupMode;
export const isFileSystemAccessSupported = fs.isFileSystemAccessSupported;

function nextDue(lastBackupAt) {
  return (lastBackupAt || 0) + DAY_MS;
}

export async function getBackupStatus() {
  const cfg = await db.getBackupConfig();
  const mode = getBackupMode();
  const handle = mode === "fsa" ? await fs.getHandle() : null;
  const perm = handle ? await fs.queryPermission(handle) : "no-handle";
  const last = cfg.lastBackupAt || 0;
  return {
    mode,
    supported: true,
    enabled: mode === "native" ? cfg.enabled !== false : !!cfg.enabled,
    hasHandle: mode === "native" || mode === "download" || !!handle,
    fileName: cfg.fileName || (mode === "native" ? fs.DEFAULT_FILE : null),
    lastBackupAt: last,
    nextDueAt: last ? nextDue(last) : 0,
    permissionState: mode === "fsa" ? perm : "granted",
    backedUpCount: (cfg.backedUpIds || []).length,
    isDue: !last || Date.now() >= nextDue(last),
  };
}

export async function configureBackup() {
  const mode = getBackupMode();
  if (mode === "native") {
    return db.setBackupConfig({ enabled: true, fileName: fs.DEFAULT_FILE });
  }
  if (mode !== "fsa") return null;
  const handle = await fs.pickBackupFile();
  if (!handle) return null;
  return db.setBackupConfig({
    fileName: handle.name,
    enabled: true,
    lastBackupAt: 0,
    backedUpIds: [],
  });
}

export async function pauseBackup()  { return db.setBackupConfig({ enabled: false }); }
export async function resumeBackup() { return db.setBackupConfig({ enabled: true }); }

export async function disconnectBackup() {
  await fs.setHandle(null);
  return db.setBackupConfig({
    enabled: false,
    fileName: getBackupMode() === "native" ? fs.DEFAULT_FILE : null,
    lastBackupAt: 0,
    backedUpIds: [],
  });
}

async function collectNewRows(cfg) {
  const [allReadings, allProfiles] = await Promise.all([db.listAllReadings(), db.listProfiles()]);
  const nameById = Object.fromEntries(allProfiles.map((p) => [p.id, p.name]));
  const backedUp = new Set(cfg.backedUpIds || []);
  const newOnes = allReadings
    .filter((r) => !backedUp.has(r.id))
    .sort((a, b) => new Date(a.taken) - new Date(b.taken));
  return { newOnes, nameById, allReadings };
}

function rowsToChunk(newOnes, nameById, includeHeader) {
  const parts = [];
  if (includeHeader) parts.push(CSV_HEADER);
  for (const r of newOnes) parts.push(readingToCsvRow(r, nameById[r.profileId] || ""));
  return parts.join("\n") + "\n";
}

async function writeNativeAppend(cfg) {
  const { newOnes, nameById } = await collectNewRows(cfg);
  if (newOnes.length === 0) {
    await db.setBackupConfig({ lastBackupAt: Date.now(), enabled: true, fileName: fs.DEFAULT_FILE });
    return { ok: true, wrote: 0, reason: "no-new-data" };
  }
  const existing = await fs.readNativeBackup();
  const chunk = rowsToChunk(newOnes, nameById, !existing.trim());
  const next = existing ? (existing.endsWith("\n") ? existing : existing + "\n") + chunk : chunk;
  await fs.writeNativeBackup(next);
  await db.setBackupConfig({
    enabled: true,
    fileName: fs.DEFAULT_FILE,
    lastBackupAt: Date.now(),
    backedUpIds: [...(cfg.backedUpIds || []), ...newOnes.map((r) => r.id)],
  });
  return { ok: true, wrote: newOnes.length, reason: "written" };
}

async function writeFsaAppend(cfg, handle) {
  const { newOnes, nameById } = await collectNewRows(cfg);
  if (newOnes.length === 0) {
    await db.setBackupConfig({ lastBackupAt: Date.now() });
    return { ok: true, wrote: 0, reason: "no-new-data" };
  }
  await fs.appendToBackupFile(handle, (isEmpty) => rowsToChunk(newOnes, nameById, isEmpty));
  await db.setBackupConfig({
    lastBackupAt: Date.now(),
    backedUpIds: [...(cfg.backedUpIds || []), ...newOnes.map((r) => r.id)],
  });
  return { ok: true, wrote: newOnes.length, reason: "written" };
}

async function writeDownloadCopy() {
  const [allReadings, allProfiles] = await Promise.all([db.listAllReadings(), db.listProfiles()]);
  const namesById = Object.fromEntries(allProfiles.map((p) => [p.id, p.name]));
  const csv = readingsToCsv(allReadings, namesById, { includeHeader: true });
  const stamp = new Date().toISOString().slice(0, 10);
  const filename = `bp-note-backup-${stamp}.csv`;
  fs.downloadCsv(csv, filename);
  await db.setBackupConfig({
    lastBackupAt: Date.now(),
    fileName: filename,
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
  const handle = await fs.getHandle();
  if (!handle) return { ok: false, wrote: 0, reason: "no-handle" };
  let perm = await fs.queryPermission(handle);
  if (perm !== "granted") {
    perm = await fs.requestPermission(handle);
    if (perm !== "granted") return { ok: false, wrote: 0, reason: "permission-denied" };
  }
  return writeFsaAppend(cfg, handle);
}

export async function runBackupIfDue({ force = false } = {}) {
  try {
    const mode = getBackupMode();
    const cfg = await db.getBackupConfig();
    const enabled = mode === "native" ? cfg.enabled !== false && !!cfg.lastBackupAt : !!cfg.enabled;
    if (!enabled && !force) return { ok: false, wrote: 0, reason: "disabled" };
    if (!force && cfg.lastBackupAt && Date.now() < nextDue(cfg.lastBackupAt)) {
      return { ok: false, wrote: 0, reason: "not-due" };
    }
    if (mode === "native") {
      if (!cfg.lastBackupAt && !force) return { ok: false, wrote: 0, reason: "disabled" };
      return writeNativeAppend(cfg);
    }
    if (mode === "download") return { ok: false, wrote: 0, reason: "manual-only" };
    const handle = await fs.getHandle();
    if (!handle) return { ok: false, wrote: 0, reason: "no-handle" };
    const perm = await fs.queryPermission(handle);
    if (perm !== "granted") return { ok: false, wrote: 0, reason: "permission-required" };
    return writeFsaAppend(cfg, handle);
  } catch (e) {
    // eslint-disable-next-line no-console
    console.warn("Auto-backup failed:", e);
    return { ok: false, wrote: 0, reason: "error" };
  }
}

export async function shareBackupFile() {
  return fs.shareNativeBackup();
}
