import { useMemo, useState } from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { getDefaultTags, dedupeTags, normalizeTag } from "../lib/tags.js";
import { useTheme } from "../theme";
import { Chip, Input } from "../ui";

/**
 * Tag chip input with suggestions.
 * value: string[]; onChange(tags); suggestions: previously used tags
 */
export default function TagInput({ value = [], onChange, suggestions = [] }) {
  const { t: tr } = useTranslation();
  const { colors, borderWidth } = useTheme();
  const [text, setText] = useState("");

  const selected = value;
  const selectedLower = useMemo(() => new Set(selected.map((t) => t.toLowerCase())), [selected]);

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
    if (!t || selectedLower.has(t.toLowerCase())) { setText(""); return; }
    onChange(dedupeTags([...selected, t]));
    setText("");
  };
  const remove = (t) => onChange(selected.filter((x) => x.toLowerCase() !== t.toLowerCase()));

  return (
    <View style={{ gap: 8 }}>
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          gap: 6,
          alignItems: "center",
          backgroundColor: colors.panel2,
          borderColor: colors.border,
          borderWidth,
          borderRadius: 10,
          paddingVertical: 6,
          paddingHorizontal: 10,
          minHeight: 44,
        }}
      >
        {selected.map((t) => (
          <Chip key={t} label={t} small onRemove={() => remove(t)} />
        ))}
        <Input
          value={text}
          onChangeText={(v) => {
            if (v.endsWith(",")) add(v.slice(0, -1));
            else setText(v);
          }}
          onSubmit={() => add(text)}
          blurOnSubmit={false}
          onKeyPress={(e) => {
            if (e.nativeEvent.key === "Backspace" && !text && selected.length) remove(selected[selected.length - 1]);
          }}
          placeholder={selected.length ? "" : tr("form.tagsPlaceholder")}
          style={{ flex: 1, minWidth: 120, backgroundColor: "transparent", borderWidth: 0, paddingVertical: 4, paddingHorizontal: 2 }}
          autoCapitalize="none"
          returnKeyType="done"
        />
      </View>
      {filtered.length > 0 && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {filtered.map((t) => (
            <Chip key={t} label={`+ ${t}`} small outline onPress={() => add(t)} />
          ))}
        </View>
      )}
    </View>
  );
}
