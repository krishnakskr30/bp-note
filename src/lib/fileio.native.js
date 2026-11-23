// iOS/Android file hand-off using expo-file-system + expo-sharing.
//
// Reports are only ever written to a private cache folder and handed to the OS
// share sheet ("Save to Files", Drive, Mail, …). Nothing is left in Documents,
// and the folder is emptied on next launch and when the user erases their data.

import { Directory, File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { DEFAULT_FILE as BACKUP_FILE } from "./backupFs";

const shareDir = () => new Directory(Paths.cache, "share");
// Exports went to Documents/exports in earlier builds; that folder is no longer user-visible.
const legacyExportsDir = () => new Directory(Paths.document, "exports");

function removeDir(dir) {
  try { if (dir.exists) dir.delete(); } catch {}
}

const UTI = {
  "application/pdf": "com.adobe.pdf",
  "text/csv": "public.comma-separated-values-text",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "org.openxmlformats.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "org.openxmlformats.wordprocessingml.document",
};

async function writeFile(dir, filename, bytes) {
  const f = new File(dir, filename);
  if (f.exists) f.delete();
  f.create();
  await f.write(bytes);
  return f;
}

/** "Export": the share sheet's "Save to Files" / "Save to device" is the save path on mobile. */
export async function saveFile({ bytes, filename, mimeType }) {
  const r = await shareFile({ bytes, filename, mimeType, title: filename });
  return { ...r, method: r.shared ? "shared" : r.method };
}

/** "Share": write to the private share cache, open the OS share sheet. */
export async function shareFile({ bytes, filename, mimeType, title }) {
  const dir = shareDir();
  if (!dir.exists) dir.create();
  const f = await writeFile(dir, filename, bytes);
  if (!(await Sharing.isAvailableAsync())) {
    return { shared: false, method: "unavailable", uri: f.uri };
  }
  await Sharing.shareAsync(f.uri, {
    mimeType: mimeType || "application/octet-stream",
    UTI: UTI[mimeType],
    dialogTitle: title || "Share report",
  });
  return { shared: true, method: "native" };
}

/** Read a picked document (from expo-document-picker) as text. */
export async function readPickedText(asset) {
  const f = new File(asset.uri);
  return f.text();
}

/** Remove temporary share copies (and legacy Documents/exports). Safe to call on every launch. */
export function cleanupShareCache() {
  removeDir(shareDir());
  removeDir(legacyExportsDir());
}

/** Delete every health-data file the app wrote outside the database (used by "erase everything"). */
export function wipeLocalFiles() {
  cleanupShareCache();
  try {
    const backup = new File(Paths.document, BACKUP_FILE);
    if (backup.exists) backup.delete();
  } catch {}
}
