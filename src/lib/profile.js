import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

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

export function parseBirthDate(iso) {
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

/**
 * Let the user pick a photo, shrink it to a small square JPEG and return it as
 * a data URL (stored inline with the profile). Returns null when cancelled.
 */
export async function pickProfilePhoto(maxSize = 320) {
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.9,
    exif: false,
  });
  if (res.canceled || !res.assets?.length) return null;
  const asset = res.assets[0];

  const srcW = asset.width || maxSize;
  const srcH = asset.height || maxSize;
  const scale = Math.min(1, maxSize / Math.max(srcW, srcH));

  const ctx = ImageManipulator.manipulate(asset.uri);
  if (scale < 1) {
    ctx.resize({ width: Math.max(1, Math.round(srcW * scale)), height: Math.max(1, Math.round(srcH * scale)) });
  }
  const image = await ctx.renderAsync();
  const out = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.82, base64: true });
  if (!out.base64) throw new Error("Could not read that image.");
  return `data:image/jpeg;base64,${out.base64}`;
}
