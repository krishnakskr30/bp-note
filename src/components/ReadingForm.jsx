import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { nowLocalISO } from "../lib/bp.js";
import { categorizeBP } from "../lib/categories.js";
import TagInput from "./TagInput.jsx";

const empty = (weightUnit = "kg") => ({
  useBp: true,
  useSpo2: false,
  useWeight: false,
  systolic: "",
  diastolic: "",
  pulse: "",
  spo2: "",
  weight: "",
  weightUnit,
  arm: "",
  notes: "",
  tags: [],
  taken: nowLocalISO(),
});

const POSITIONS = [
  { value: "Left", key: "form.positions.left" },
  { value: "Right", key: "form.positions.right" },
  { value: "Sitting", key: "form.positions.sitting" },
  { value: "Standing", key: "form.positions.standing" },
  { value: "Lying", key: "form.positions.lying" },
];

const BP_CAT_KEY = {
  Low: "Low",
  Normal: "Normal",
  Elevated: "Elevated",
  "Stage 1": "Stage1",
  "Stage 2": "Stage2",
  Crisis: "Crisis",
};
const SPO2_CAT_KEY = {
  Normal: "Normal",
  "Mild low": "MildLow",
  "Severe low": "SevereLow",
};

export default function ReadingForm({ onAdd, defaultWeightUnit = "kg", tagSuggestions = [] }) {
  const { t } = useTranslation();
  const [form, setForm] = useState(() => empty(defaultWeightUnit));
  const [showDetails, setShowDetails] = useState(false);

  const set = (k) => (e) =>
    setForm((f) => ({
      ...f,
      [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value,
    }));
  const toggle = (k) => () => setForm((f) => ({ ...f, [k]: !f[k] }));
  const setField = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const bpCat = useMemo(() => {
    const s = parseInt(form.systolic, 10);
    const d = parseInt(form.diastolic, 10);
    if (!form.useBp || !Number.isFinite(s) || !Number.isFinite(d)) return null;
    return categorizeBP(s, d);
  }, [form.useBp, form.systolic, form.diastolic]);

  const spo2Cat = useMemo(() => {
    const v = parseInt(form.spo2, 10);
    if (!form.useSpo2 || !Number.isFinite(v)) return null;
    if (v >= 95) return { label: "Normal", cls: "cat-normal" };
    if (v >= 90) return { label: "Mild low", cls: "cat-elevated" };
    return { label: "Severe low", cls: "cat-crisis" };
  }, [form.useSpo2, form.spo2]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const metrics = {};

    if (form.useBp) {
      const s = parseInt(form.systolic, 10);
      const d = parseInt(form.diastolic, 10);
      if (Number.isFinite(s) && Number.isFinite(d)) {
        metrics.bp = { systolic: s, diastolic: d };
      }
      const p = form.pulse === "" ? null : parseInt(form.pulse, 10);
      if (Number.isFinite(p)) metrics.pulse = p;
    }

    if (form.useSpo2) {
      const v = parseInt(form.spo2, 10);
      if (Number.isFinite(v)) metrics.spo2 = v;
    }

    if (form.useWeight) {
      const v = parseFloat(form.weight);
      if (Number.isFinite(v)) metrics.weight = { value: v, unit: form.weightUnit };
    }

    if (Object.keys(metrics).length === 0) {
      alert(t("form.atLeastOne"));
      return;
    }

    onAdd({
      arm: form.arm,
      notes: form.notes.trim(),
      tags: form.tags,
      taken: new Date(form.taken).toISOString(),
      metrics,
    });

    setForm(empty(form.weightUnit));
    setShowDetails(false);
  };

  return (
    <form className="log-form" onSubmit={handleSubmit}>
      <section className="card log-when-card">
        <label htmlFor="taken">{t("form.when")}</label>
        <div className="log-when-row">
          <input
            id="taken"
            type="datetime-local"
            required
            value={form.taken}
            onChange={set("taken")}
          />
          <button
            type="button"
            className="secondary log-now-btn"
            onClick={() => setField("taken", nowLocalISO())}
          >
            {t("form.now")}
          </button>
        </div>
      </section>

      <section className={`card log-metric ${form.useBp ? "on" : "off"}`}>
        <button type="button" className="log-metric-toggle" onClick={toggle("useBp")}>
          <span className={`log-check ${form.useBp ? "checked" : ""}`} aria-hidden="true" />
          <span className="log-metric-title">{t("metrics.bp")}</span>
          <span className="metric-unit">mmHg</span>
        </button>
        {form.useBp && (
          <div className="log-metric-body">
            <div className="bp-readout">
              <div className="bp-num">
                <input
                  id="systolic"
                  className="bp-input"
                  type="number"
                  inputMode="numeric"
                  min="40"
                  max="300"
                  placeholder="120"
                  aria-label={t("metrics.systolic")}
                  value={form.systolic}
                  onChange={set("systolic")}
                  autoComplete="off"
                />
                <span className="bp-caption">{t("metrics.systolic")}</span>
              </div>
              <span className="bp-slash" aria-hidden="true">/</span>
              <div className="bp-num">
                <input
                  id="diastolic"
                  className="bp-input"
                  type="number"
                  inputMode="numeric"
                  min="20"
                  max="200"
                  placeholder="80"
                  aria-label={t("metrics.diastolic")}
                  value={form.diastolic}
                  onChange={set("diastolic")}
                  autoComplete="off"
                />
                <span className="bp-caption">{t("metrics.diastolic")}</span>
              </div>
            </div>
            {bpCat && (
              <div className="log-cat-row">
                <span className={`cat ${bpCat.cls}`}>{t(`form.cats.${BP_CAT_KEY[bpCat.label] || "Normal"}`)}</span>
              </div>
            )}
            <div className="log-pulse-row">
              <label htmlFor="pulse">{t("metrics.pulseBpm")}</label>
              <input
                id="pulse"
                type="number"
                inputMode="numeric"
                min="20"
                max="250"
                placeholder="72"
                value={form.pulse}
                onChange={set("pulse")}
              />
            </div>
            <div className="log-context">
              <div className="log-context-label">{t("form.context")}</div>
              <div className="choice-chips" role="group" aria-label={t("form.armPosition")}>
                {POSITIONS.map(({ value, key }) => (
                  <button
                    key={value}
                    type="button"
                    className={`choice-chip ${form.arm === value ? "active" : ""}`}
                    aria-pressed={form.arm === value}
                    onClick={() => setField("arm", form.arm === value ? "" : value)}
                  >
                    {t(key)}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      <section className={`card log-metric ${form.useSpo2 ? "on" : "off"}`}>
        <button type="button" className="log-metric-toggle" onClick={toggle("useSpo2")}>
          <span className={`log-check ${form.useSpo2 ? "checked" : ""}`} aria-hidden="true" />
          <span className="log-metric-title">{t("metrics.spo2")}</span>
          <span className="metric-unit">%</span>
        </button>
        {form.useSpo2 && (
          <div className="log-metric-body">
            <div className="log-single-value">
              <input
                id="spo2"
                className="bp-input"
                type="number"
                inputMode="numeric"
                min="50"
                max="100"
                step="1"
                placeholder="98"
                aria-label={t("metrics.spo2Full")}
                value={form.spo2}
                onChange={set("spo2")}
              />
              <span className="bp-caption">{t("metrics.spo2Full")}</span>
            </div>
            {spo2Cat && (
              <div className="log-cat-row">
                <span className={`cat ${spo2Cat.cls}`}>
                  {t(`form.spo2Cats.${SPO2_CAT_KEY[spo2Cat.label] || "Normal"}`)}
                </span>
              </div>
            )}
          </div>
        )}
      </section>

      <section className={`card log-metric ${form.useWeight ? "on" : "off"}`}>
        <button type="button" className="log-metric-toggle" onClick={toggle("useWeight")}>
          <span className={`log-check ${form.useWeight ? "checked" : ""}`} aria-hidden="true" />
          <span className="log-metric-title">{t("metrics.weight")}</span>
          <span className="metric-unit">{form.weightUnit}</span>
        </button>
        {form.useWeight && (
          <div className="log-metric-body">
            <div className="row">
              <div>
                <label htmlFor="weight">{t("metrics.weightValue")}</label>
                <input
                  id="weight"
                  type="number"
                  inputMode="decimal"
                  min="1"
                  max="700"
                  step="0.1"
                  placeholder="72.4"
                  value={form.weight}
                  onChange={set("weight")}
                />
              </div>
              <div>
                <label htmlFor="weightUnit">{t("metrics.unit")}</label>
                <select id="weightUnit" value={form.weightUnit} onChange={set("weightUnit")}>
                  <option value="kg">kg</option>
                  <option value="lb">lb</option>
                </select>
              </div>
            </div>
          </div>
        )}
      </section>

      <section className="card log-metric">
        <button
          type="button"
          className="log-metric-toggle"
          onClick={() => setShowDetails((v) => !v)}
          aria-expanded={showDetails}
        >
          <span className={`log-check ${showDetails || form.notes || form.tags.length ? "checked" : ""}`} aria-hidden="true" />
          <span className="log-metric-title">{t("form.moreDetails")}</span>
        </button>
        {showDetails && (
          <div className="log-metric-body">
            <div className="row single">
              <div>
                <label>{t("form.tags")}</label>
                <TagInput
                  value={form.tags}
                  suggestions={tagSuggestions}
                  onChange={(tags) => setForm((f) => ({ ...f, tags }))}
                />
              </div>
            </div>
            <div className="row single">
              <div>
                <label htmlFor="notes">{t("form.notes")}</label>
                <textarea
                  id="notes"
                  placeholder={t("form.notesPlaceholder")}
                  value={form.notes}
                  onChange={set("notes")}
                />
              </div>
            </div>
          </div>
        )}
      </section>

      <div className="log-actions">
        <button type="submit" className="log-save">{t("actions.save")}</button>
        <button
          type="button"
          className="secondary"
          onClick={() => {
            setForm(empty(form.weightUnit));
            setShowDetails(false);
          }}
        >
          {t("actions.clear")}
        </button>
      </div>
    </form>
  );
}
