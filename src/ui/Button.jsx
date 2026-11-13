import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { useTheme } from "../theme";

/**
 * variant: primary | secondary | danger | ghost | row (small outlined, used in lists)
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
  accessibilityLabel,
  testID,
}) {
  const { colors, borderWidth, contrast } = useTheme();

  const palette = {
    primary: { bg: colors.accent, fg: colors.onAccent, border: colors.accent },
    secondary: { bg: "transparent", fg: colors.text, border: colors.border },
    danger: { bg: "transparent", fg: colors.danger, border: colors.border },
    ghost: { bg: "transparent", fg: colors.muted, border: "transparent" },
    row: { bg: "transparent", fg: colors.muted, border: colors.border },
  }[variant] || {};

  const padV = big ? 14 : small || variant === "row" ? 6 : 10;
  const padH = big ? 16 : small || variant === "row" ? 10 : 12;
  const fontSize = big ? 16 : small || variant === "row" ? 12 : 15;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      style={({ pressed }) => [
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
          borderWidth: variant === "ghost" && !contrast ? 0 : borderWidth,
          borderRadius: variant === "row" ? 8 : 10,
          paddingVertical: padV,
          paddingHorizontal: padH,
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "row",
          gap: 6,
          opacity: disabled ? 0.5 : pressed ? 0.75 : 1,
          alignSelf: "flex-start",
        },
        style,
      ]}
    >
      {loading ? <ActivityIndicator size="small" color={palette.fg} /> : left ? <View>{left}</View> : null}
      {title != null || typeof children === "string" ? (
        <Text style={[{ color: palette.fg, fontWeight: "600", fontSize }, textStyle]}>{title ?? children}</Text>
      ) : (
        children
      )}
    </Pressable>
  );
}
