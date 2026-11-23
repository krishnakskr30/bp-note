// Categorization functions. Kept separate from metrics.js so
// they can be tested / evolved independently.

/** American Heart Association BP categories. */
export function categorizeBP(sys, dia) {
  if (sys < 90 || dia < 60)     return { label: "Low",      cls: "cat-low" };
  if (sys >= 180 || dia >= 120) return { label: "Crisis",   cls: "cat-crisis" };
  if (sys >= 140 || dia >= 90)  return { label: "Stage 2",  cls: "cat-stage2" };
  if (sys >= 130 || dia >= 80)  return { label: "Stage 1",  cls: "cat-stage1" };
  if (sys >= 120 && dia < 80)   return { label: "Elevated", cls: "cat-elevated" };
  return { label: "Normal", cls: "cat-normal" };
}

/** i18n key suffixes for category labels (form.cats.*, form.spo2Cats.*, advice.*). */
export const BP_CAT_KEY = { Low: "Low", Normal: "Normal", Elevated: "Elevated", "Stage 1": "Stage1", "Stage 2": "Stage2", Crisis: "Crisis" };
export const SPO2_CAT_KEY = { Normal: "Normal", "Mild low": "MildLow", "Severe low": "SevereLow" };
