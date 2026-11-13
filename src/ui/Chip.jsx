import { Pressable, Text, View } from "react-native";
import { useTheme, categoryColors } from "../theme";

/** Rounded selectable chip (positions, metric tabs, tag suggestions). */
export function Chip({ label, active = false, onPress, onRemove, small = false, outline = false, style }) {
  const { colors, borderWidth } = useTheme();
  const bg = active ? colors.accent : outline ? "transparent" : colors.chipBg;
  const fg = active ? colors.onAccent : outline ? colors.muted : colors.accent;
  const border = active ? colors.accent : outline ? colors.border : "transparent";
  const content = (
    <View
      style={[
        {
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
          paddingVertical: small ? 3 : 7,
          paddingHorizontal: small ? 9 : 12,
          borderRadius: 999,
          backgroundColor: bg,
          borderColor: border,
          borderWidth,
        },
        style,
      ]}
    >
      <Text style={{ color: fg, fontSize: small ? 11 : 13, fontWeight: "600" }}>{label}</Text>
      {onRemove ? (
        <Pressable onPress={onRemove} hitSlop={8} accessibilityLabel={`Remove ${label}`}>
          <Text style={{ color: fg, fontSize: 15, lineHeight: 15, opacity: 0.8 }}>×</Text>
        </Pressable>
      ) : null}
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: active }}
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
      {content}
    </Pressable>
  );
}

/** Category pill (BP / SpO₂ classification). */
export function CategoryBadge({ cls, label, style }) {
  const { colors, contrast } = useTheme();
  const c = categoryColors(colors, cls, contrast);
  return (
    <View
      style={[
        {
          paddingVertical: 2,
          paddingHorizontal: 8,
          borderRadius: 999,
          backgroundColor: c.bg,
          borderColor: c.border,
          borderWidth: contrast ? 2 : 0,
          alignSelf: "flex-start",
        },
        style,
      ]}
    >
      <Text style={{ color: c.fg, fontSize: 11, fontWeight: "700", letterSpacing: 0.3 }}>{label}</Text>
    </View>
  );
}
