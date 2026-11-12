/** Gender keys stored on a profile. Empty string = not set. */
export const GENDERS = ["female", "male", "other", "preferNotToSay"];

/**
 * Age in whole years from an ISO `YYYY-MM-DD` birth date.
 * Recalculated from today, so it increments on each birthday.
 */
export function ageFromBirthDate(iso, now = new Date()) {
  const birth = parseBirthDate(iso);
  if (!birth || birth > now) return null;

  let years = now.getFullYear() - birth.getFullYear();
  const monthDelta = now.getMonth() - birth.getMonth();
  if (monthDelta < 0 || (monthDelta === 0 && now.getDate() < birth.getDate())) {
    years -= 1;
  }
  return years >= 0 ? years : null;
}

/** Months of age when under 1 year, otherwise years. */
export function ageParts(iso, now = new Date()) {
  const years = ageFromBirthDate(iso, now);
  if (years == null) return null;
  if (years >= 1) return { unit: "years", count: years };

  const birth = parseBirthDate(iso);
  let months = (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth());
  if (now.getDate() < birth.getDate()) months -= 1;
  return { unit: months <= 0 ? "newborn" : "months", count: Math.max(0, months) };
}

export function todayIsoDate(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseBirthDate(iso) {
  if (!iso || typeof iso !== "string") return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const date = new Date(y, m - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
  return date;
}

/** Shrink a picked photo to a JPEG data URL suitable for IndexedDB. */
export async function compressPhoto(file, maxSize = 320) {
  if (!file || !String(file.type || "").startsWith("image/")) {
    throw new Error("Please choose an image file.");
  }

  const source = await loadImageSource(file);
  const srcW = source.width;
  const srcH = source.height;
  const scale = Math.min(1, maxSize / Math.max(srcW, srcH));
  const width = Math.max(1, Math.round(srcW * scale));
  const height = Math.max(1, Math.round(srcH * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d").drawImage(source, 0, 0, width, height);
  source.close?.();
  return canvas.toDataURL("image/jpeg", 0.82);
}

async function loadImageSource(file) {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      try {
        return await createImageBitmap(file);
      } catch {
        /* fall through to Image */
      }
    }
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read that image."));
    };
    img.src = url;
  });
}
