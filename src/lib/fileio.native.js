// iOS/Android file hand-off using expo-file-system + expo-sharing.

import { Directory, File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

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

/** "Export": save into the app's Documents/exports folder (visible in Files / file managers). */
export async function saveFile({ bytes, filename, mimeType }) {
  const dir = new Directory(Paths.document, "exports");
  if (!dir.exists) dir.create();
  const f = await writeFile(dir, filename, bytes);
  return { method: "saved", uri: f.uri, path: `Documents/exports/${filename}` };
}

/** "Share": write to cache, open the OS share sheet. */
export async function shareFile({ bytes, filename, mimeType, title }) {
  const f = await writeFile(Paths.cache, filename, bytes);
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
