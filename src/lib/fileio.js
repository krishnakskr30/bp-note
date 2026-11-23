// Web: save = browser download, share = Web Share API with files (falls back
// to download). iOS/Android live in fileio.native.js.

function toBlob(bytes, mimeType) {
  return new Blob([bytes], { type: mimeType || "application/octet-stream" });
}

export function downloadBytes({ bytes, filename, mimeType }) {
  const url = URL.createObjectURL(toBlob(bytes, mimeType));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** "Export": hand the file to the user. */
export async function saveFile({ bytes, filename, mimeType }) {
  downloadBytes({ bytes, filename, mimeType });
  return { method: "download" };
}

function canWebShareFiles(file) {
  if (typeof navigator === "undefined" || typeof navigator.canShare !== "function") return false;
  try { return navigator.canShare({ files: [file] }); } catch { return false; }
}

/** "Share": OS/browser share sheet, or download when sharing is unavailable. */
export async function shareFile({ bytes, filename, mimeType, title, text }) {
  try {
    const file = new File([toBlob(bytes, mimeType)], filename, { type: mimeType || "application/octet-stream" });
    if (canWebShareFiles(file)) {
      await navigator.share({ files: [file], title, text });
      return { shared: true, method: "web-share" };
    }
  } catch (e) {
    if (e && (e.name === "AbortError" || /cancel/i.test(e.message || ""))) {
      return { shared: false, method: "cancelled" };
    }
    // eslint-disable-next-line no-console
    console.warn("Share failed, falling back to download:", e);
  }
  downloadBytes({ bytes, filename, mimeType });
  return { shared: false, downloaded: true, method: "download-fallback" };
}

/** Read a picked document (from expo-document-picker) as text. */
export async function readPickedText(asset) {
  if (asset?.file && typeof asset.file.text === "function") return asset.file.text();
  const res = await fetch(asset.uri);
  return res.text();
}

/** Web: downloads belong to the browser, nothing to clean up. */
export function cleanupShareCache() {}
export function wipeLocalFiles() {}
