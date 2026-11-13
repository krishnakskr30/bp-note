import { forwardRef, useState } from "react";
import { Platform, TextInput, View } from "react-native";
import { useTheme } from "../theme";
import { T } from "./Text";

/**
 * Themed text input. `big` renders the large centred number box used for BP values.
 */
export const Input = forwardRef(function Input(
  { style, big = false, multiline = false, onSubmit, ...rest },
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
      style={[
        {
          color: colors.text,
          backgroundColor: colors.panel2,
          borderColor: focused ? colors.accent : colors.border,
          borderWidth,
          borderRadius: big ? 14 : 10,
          paddingVertical: big ? 14 : 10,
          paddingHorizontal: big ? 8 : 12,
          fontSize: big ? 36 : 15,
          fontWeight: big ? "700" : "400",
          textAlign: big ? "center" : "left",
          minHeight: multiline ? 72 : undefined,
          textAlignVertical: multiline ? "top" : "center",
          fontVariant: big ? ["tabular-nums"] : undefined,
          ...(Platform.OS === "web" ? { outlineStyle: "none" } : null),
        },
        style,
      ]}
      {...rest}
    />
  );
});

/** Label + control. `inline` puts them side by side (settings rows). */
export function Field({ label, children, inline = false, style }) {
  return inline ? (
    <View style={[{ flexDirection: "row", alignItems: "center", gap: 10, flexWrap: "wrap" }, style]}>
      <T variant="label" style={{ marginBottom: 0 }}>{label}</T>
      {children}
    </View>
  ) : (
    <View style={style}>
      {label ? <T variant="label">{label}</T> : null}
      {children}
    </View>
  );
}
