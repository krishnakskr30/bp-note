import { ActivityIndicator, Pressable, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useTheme } from "../theme";

/**
 * variant: primary | secondary | danger | ghost | row (small outlined, used in lists)
 * icon: optional Ionicons name shown before the title. With no title the button is
 * icon-only and must get an accessibilityLabel.
 * Every variant keeps a 44pt minimum touch target.
 */
export function Button({
  title,
  children,
  onPress,
  variant = "primary",
  small = false,
  big = false,
  disabled = false,
  loading = false,
  style,
  textStyle,
  left,
  icon,
  accessibilityLabel,
  testID,
}) {
  const { colors, borderWidth, contrast } = useTheme();

  const palette = {
    primary: { bg: colors.accent, fg: colors.onAccent, border: colors.accent },
    secondary: { bg: "transparent", fg: colors.text, border: colors.control },
    danger: { bg: "transparent", fg: colors.danger, border: colors.danger },
    ghost: { bg: "transparent", fg: colors.accent, border: "transparent" },
    row: { bg: "transparent", fg: colors.muted, border: colors.border },
  }[variant] || {};

  const compact = small || variant === "row";
  const iconOnly = icon && title == null && children == null;
  const padV = big ? 14 : compact ? 8 : 11;
  const padH = iconOnly ? 10 : big ? 20 : compact ? 12 : 16;
  const fontSize = big ? 17 : compact ? 14 : 16;
  const iconSize = big ? 22 : 20;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      testID={testID}
      hitSlop={compact ? 4 : 0}
      style={({ pressed }) => [
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
          borderWidth: variant === "ghost" && !contrast ? 0 : borderWidth,
          borderRadius: 12,
          minHeight: big ? 52 : 44,
          minWidth: 44,
          paddingVertical: padV,
          paddingHorizontal: padH,
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "row",
          gap: 8,
          opacity: disabled ? 0.45 : pressed ? 0.7 : 1,
          alignSelf: "flex-start",
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={palette.fg} />
      ) : icon ? (
        <Ionicons name={icon} size={iconSize} color={palette.fg} accessibilityElementsHidden importantForAccessibility="no" />
      ) : left ? (
        <View>{left}</View>
      ) : null}
      {title != null || typeof children === "string" ? (
        <Text style={[{ color: palette.fg, fontWeight: "600", fontSize }, textStyle]}>{title ?? children}</Text>
      ) : (
        children
      )}
    </Pressable>
  );
}
