import { Pressable, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useTheme, categoryColors } from "../theme";

/** Rounded selectable chip (positions, metric tabs, tag suggestions). */
export function Chip({ label, active = false, onPress, onRemove, small = false, outline = false, style, accessibilityRole }) {
  const { colors, borderWidth } = useTheme();
  const bg = active ? colors.accent : outline ? "transparent" : colors.chipBg;
  const fg = active ? colors.onAccent : outline ? colors.text : colors.accent;
  const border = active ? colors.accent : outline ? colors.control : "transparent";
  const content = (
    <View
      style={[
        {
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
          minHeight: small ? 32 : 40,
          paddingVertical: small ? 4 : 8,
          paddingHorizontal: small ? 10 : 14,
          borderRadius: 999,
          backgroundColor: bg,
          borderColor: border,
          borderWidth,
        },
        style,
      ]}
    >
      {active && !small ? (
        <Ionicons name="checkmark" size={16} color={fg} accessibilityElementsHidden importantForAccessibility="no" />
      ) : null}
      <Text style={{ color: fg, fontSize: small ? 13 : 15, fontWeight: "600" }}>{label}</Text>
      {onRemove ? (
        <Pressable onPress={onRemove} hitSlop={12} accessibilityRole="button" accessibilityLabel={`Remove ${label}`}>
          <Ionicons name="close-circle" size={18} color={fg} />
        </Pressable>
      ) : null}
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable
      onPress={onPress}
      hitSlop={small ? 6 : 2}
      accessibilityRole={accessibilityRole || "button"}
      accessibilityState={accessibilityRole === "radio" ? { checked: active } : { selected: active }}
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
    >
      {content}
    </Pressable>
  );
}

/** Category pill (BP / SpO₂ classification). Always carries a text label, so colour is never the only signal. */
export function CategoryBadge({ cls, label, style, large = false }) {
  const { colors, contrast } = useTheme();
  const c = categoryColors(colors, cls, contrast);
  return (
    <View
      style={[
        {
          paddingVertical: large ? 5 : 3,
          paddingHorizontal: large ? 12 : 9,
          borderRadius: 999,
          backgroundColor: c.bg,
          borderColor: c.border,
          borderWidth: contrast ? 2 : 0,
          alignSelf: "flex-start",
        },
        style,
      ]}
    >
      <Text style={{ color: c.fg, fontSize: large ? 15 : 13, fontWeight: "700" }}>{label}</Text>
    </View>
  );
}
