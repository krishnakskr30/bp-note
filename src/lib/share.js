// Universal share/download layer:
// - On native (Capacitor): writes blob to a cache file, opens the native Share sheet.
// - On web with Web Share (files): opens the browser share dialog with the file.
// - Otherwise: downloads the file as a fallback.

import { isNative } from "./platform.js";

/** Download a blob as a file. */
export function downloadBlob({ blob, filename }) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** True if the browser Web Share API can share these files. */
export function canWebShareFiles({ blob, filename, mimeType }) {
  if (typeof navigator === "undefined") return false;
  if (typeof navigator.canShare !== "function") return false;
  try {
    const file = new File([blob], filename, { type: mimeType || blob.type || "application/octet-stream" });
    return navigator.canShare({ files: [file] });
  } catch { return false; }
}

async function shareViaNative({ blob, filename, mimeType, title, text }) {
  const { Filesystem, Directory } = await import("@capacitor/filesystem");
  const { Share } = await import("@capacitor/share");

  const base64 = await blobToBase64(blob);
  const writeResult = await Filesystem.writeFile({
    path: filename,
    data: base64,
    directory: Directory.Cache,
  });

  await Share.share({
    title: title || "BP Note report",
    text: text || "",
    url: writeResult.uri,
    dialogTitle: title || "Share report",
  });
  return { shared: true, method: "native" };
}

async function shareViaWeb({ blob, filename, mimeType, title, text }) {
  const file = new File([blob], filename, { type: mimeType || blob.type || "application/octet-stream" });
  await navigator.share({ files: [file], title, text });
  return { shared: true, method: "web-share" };
}

/**
 * Share (or download-as-fallback) a blob.
 * @param {{blob:Blob, filename:string, mimeType?:string, title?:string, text?:string}} args
 * @returns {Promise<{shared:boolean, downloaded?:boolean, method?:string, error?:string}>}
 */
export async function shareBlob(args) {
  const { blob, filename, mimeType, title, text } = args;
  try {
    if (isNative()) return await shareViaNative({ blob, filename, mimeType, title, text });
    if (canWebShareFiles({ blob, filename, mimeType })) {
      return await shareViaWeb({ blob, filename, mimeType, title, text });
    }
  } catch (e) {
    // AbortError = user cancelled the share sheet. Not really an error.
    if (e && (e.name === "AbortError" || e.message?.includes("Share canceled"))) {
      return { shared: false, method: "cancelled" };
    }
    // eslint-disable-next-line no-console
    console.warn("Share failed, falling back to download:", e);
  }
  downloadBlob({ blob, filename });
  return { shared: false, downloaded: true, method: "download-fallback" };
}

async function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const raw = String(reader.result || "");
      const idx = raw.indexOf(",");
      resolve(idx >= 0 ? raw.slice(idx + 1) : raw);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
