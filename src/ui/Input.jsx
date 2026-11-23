import { forwardRef, useState } from "react";
import { Platform, TextInput, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useTheme } from "../theme";
import { T } from "./Text";

/**
 * Themed text input. `big` renders the large centred number box used for BP values.
 * `invalid` draws the error border; pair it with <Field error> so the message sits next to the field.
 */
export const Input = forwardRef(function Input(
  { style, big = false, multiline = false, invalid = false, onSubmit, ...rest },
  ref
) {
  const { colors, borderWidth } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      ref={ref}
      placeholderTextColor={colors.muted}
      multiline={multiline}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onSubmitEditing={onSubmit}
      aria-invalid={invalid || undefined}
      style={[
        {
          color: colors.text,
          backgroundColor: colors.panel2,
          borderColor: invalid ? colors.danger : focused ? colors.accent : colors.control,
          borderWidth: invalid || focused ? Math.max(2, borderWidth) : borderWidth,
          borderRadius: big ? 16 : 12,
          minHeight: big ? 72 : 48,
          paddingVertical: big ? 12 : 10,
          paddingHorizontal: big ? 8 : 14,
          fontSize: big ? 38 : 16,
          fontWeight: big ? "700" : "400",
          textAlign: big ? "center" : "left",
          textAlignVertical: multiline ? "top" : "center",
          fontVariant: big ? ["tabular-nums"] : undefined,
          ...(multiline ? { minHeight: 88 } : null),
          ...(Platform.OS === "web" ? { outlineStyle: "none" } : null),
        },
        style,
      ]}
      {...rest}
    />
  );
});

/** Inline error message shown directly under a field. */
export function FieldError({ children, style }) {
  const { colors } = useTheme();
  if (!children) return null;
  return (
    <View style={[{ flexDirection: "row", alignItems: "flex-start", gap: 6, marginTop: 6 }, style]} accessibilityLiveRegion="polite" aria-live="polite">
      <Ionicons name="alert-circle" size={16} color={colors.danger} style={{ marginTop: 2 }} accessibilityElementsHidden importantForAccessibility="no" />
      <T variant="danger" style={{ flexShrink: 1 }}>{children}</T>
    </View>
  );
}

/** Label + control (+ optional hint / error). `inline` puts them side by side (settings rows). */
export function Field({ label, hint, error, children, inline = false, style }) {
  return inline ? (
    <View style={[{ flexDirection: "row", alignItems: "center", gap: 12, flexWrap: "wrap" }, style]}>
      <T variant="label" style={{ marginBottom: 0, minWidth: 110 }}>{label}</T>
      {/* Shared width so stacked settings rows line up instead of sizing to their text. */}
      <View style={{ flexGrow: 1, flexBasis: 180, maxWidth: 280 }}>{children}</View>
    </View>
  ) : (
    <View style={style}>
      {label ? <T variant="label">{label}</T> : null}
      {children}
      {error ? <FieldError>{error}</FieldError> : hint ? <T variant="hint" style={{ marginTop: 6 }}>{hint}</T> : null}
    </View>
  );
}
