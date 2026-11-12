import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { getDefaultTags, dedupeTags, normalizeTag } from "../lib/tags.js";

/**
 * Tag chip input with suggestions.
 * @param {object} p
 * @param {string[]} p.value       - currently selected tags
 * @param {(tags:string[])=>void} p.onChange
 * @param {string[]} [p.suggestions] - user's previously used tags (highest priority)
 */
export default function TagInput({ value = [], onChange, suggestions = [] }) {
  const { t: tr } = useTranslation();
  const [text, setText] = useState("");

  const selected = value;
  const selectedLower = useMemo(
    () => new Set(selected.map((t) => t.toLowerCase())),
    [selected]
  );

  // suggestion pool: user's tags first, then translated defaults; exclude currently selected
  const pool = useMemo(() => {
    const merged = dedupeTags([...suggestions, ...getDefaultTags(tr)]);
    return merged.filter((t) => !selectedLower.has(t.toLowerCase()));
  }, [suggestions, selectedLower, tr]);

  const filtered = useMemo(() => {
    const q = text.trim().toLowerCase();
    if (!q) return pool.slice(0, 10);
    return pool.filter((t) => t.toLowerCase().includes(q)).slice(0, 10);
  }, [pool, text]);

  const add = (raw) => {
    const t = normalizeTag(raw);
    if (!t) return;
    if (selectedLower.has(t.toLowerCase())) return;
    onChange(dedupeTags([...selected, t]));
    setText("");
  };

  const remove = (t) => {
    onChange(selected.filter((x) => x.toLowerCase() !== t.toLowerCase()));
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      if (text.trim()) add(text);
    } else if (e.key === "Backspace" && !text && selected.length) {
      remove(selected[selected.length - 1]);
    }
  };

  return (
    <div className="tag-input">
      <div className="tag-chips">
        {selected.map((t) => (
          <span key={t} className="chip">
            {t}
            <button
              type="button"
              className="chip-x"
              aria-label={`Remove ${t}`}
              onClick={() => remove(t)}
            >
              ×
            </button>
          </span>
        ))}
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={selected.length ? "" : tr("form.tagsPlaceholder")}
        />
      </div>

      {filtered.length > 0 && (
        <div className="tag-suggestions">
          {filtered.map((t) => (
            <button
              key={t}
              type="button"
              className="chip suggestion"
              onClick={() => add(t)}
              title={`Add "${t}"`}
            >
              + {t}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
