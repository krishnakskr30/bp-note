// Curated default tag keys (translated at render time via i18n).
// Order matters — this is the display order in the suggestion list.
export const DEFAULT_TAG_KEYS = [
  // Medication
  "beforeBpMedicine",
  "afterBpMedicine",
  "missedMedicine",
  // Time of day
  "morning",
  "afternoon",
  "evening",
  "wokeUp",
  "beforeBed",
  // Meals
  "beforeMeal",
  "afterMeal",
  "fasting",
  // Activity & state
  "resting",
  "afterExercise",
  "stressed",
  "tired",
  "sick",
  "caffeine",
  "alcohol",
];

/**
 * Get the default tag suggestions translated for the current language.
 * @param {(key:string)=>string} t  - the i18n translator (from useTranslation)
 * @returns {string[]}
 */
export function getDefaultTags(t) {
  return DEFAULT_TAG_KEYS.map((k) => t(`tags.${k}`));
}

// Back-compat: an English fallback list (used only if no translator is available).
export const DEFAULT_TAGS = [
  "Before BP medicine", "After BP medicine", "Missed medicine",
  "Morning", "Afternoon", "Evening", "Woke up", "Before bed",
  "Before meal", "After meal", "Fasting",
  "Resting", "After exercise", "Stressed", "Tired", "Sick", "Caffeine", "Alcohol",
];

/** Normalize a tag string: trim whitespace, collapse spaces. */
export function normalizeTag(t) {
  return String(t ?? "").trim().replace(/\s+/g, " ");
}

/** Deduplicate a tag array case-insensitively, preserving original casing of first occurrence. */
export function dedupeTags(tags) {
  const out = [];
  const seen = new Set();
  for (const raw of tags) {
    const t = normalizeTag(raw);
    if (!t) continue;
    const key = t.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(t);
  }
  return out;
}

/** All tags used across the given readings, sorted by descending usage frequency. */
export function collectUsedTags(readings) {
  const counts = new Map();
  for (const r of readings) {
    for (const t of r.tags || []) {
      const key = normalizeTag(t);
      if (!key) continue;
      counts.set(key, (counts.get(key) || 0) + 1);
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([t]) => t);
}
