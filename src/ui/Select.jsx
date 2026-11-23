import { StyleSheet, View } from "react-native";
import { unstable_createElement as createElement } from "react-native-web";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useTheme } from "../theme";

/**
 * Web: a real <select>, themed. options: [{ value, label }]
 * The browser's own arrow is hidden (appearance: none) and replaced by a chevron
 * with room around it, so it matches the native Select and the text inputs.
 */
export function Select({ value, options, onChange, style, accessibilityLabel }) {
  const { colors, borderWidth } = useTheme();
  // Layout props (flex, width, margins) belong on the wrapper; the <select> fills it.
  const { flex, flexGrow, flexShrink, flexBasis, width, minWidth, maxWidth, margin, marginTop, marginBottom, marginLeft, marginRight, alignSelf, ...selectStyle } =
    StyleSheet.flatten(style) || {};
  const wrapper = { flex, flexGrow, flexShrink, flexBasis, width, minWidth: minWidth ?? 140, maxWidth, margin, marginTop, marginBottom, marginLeft, marginRight, alignSelf, justifyContent: "center" };

  return (
    <View style={wrapper}>
      {createElement("select", {
        value: String(value ?? ""),
        "aria-label": accessibilityLabel,
        onChange: (e) => {
          const raw = e.target.value;
          const match = options.find((o) => String(o.value) === raw);
          onChange?.(match ? match.value : raw);
        },
        style: [
          {
            appearance: "none",
            WebkitAppearance: "none",
            MozAppearance: "none",
            width: "100%",
            color: colors.text,
            backgroundColor: colors.panel2,
            borderColor: colors.control,
            borderWidth,
            borderStyle: "solid",
            borderRadius: 12,
            minHeight: 48,
            boxSizing: "border-box",
            paddingTop: 10,
            paddingBottom: 10,
            paddingLeft: 14,
            paddingRight: 40,
            fontSize: 16,
            lineHeight: 24,
            fontFamily: "inherit",
            outlineStyle: "none",
            cursor: "pointer",
          },
          selectStyle,
        ],
        children: options.map((o) =>
          createElement("option", { key: String(o.value), value: String(o.value), children: o.label })
        ),
      })}
      <Ionicons
        name="chevron-down"
        size={18}
        color={colors.muted}
        style={{ position: "absolute", right: 14, pointerEvents: "none" }}
        accessibilityElementsHidden
        importantForAccessibility="no"
      />
    </View>
  );
}
