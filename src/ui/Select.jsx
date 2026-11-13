import { unstable_createElement as createElement } from "react-native-web";
import { useTheme } from "../theme";

/** Web: a real <select>, themed. options: [{ value, label }] */
export function Select({ value, options, onChange, style, accessibilityLabel }) {
  const { colors, borderWidth } = useTheme();
  return createElement("select", {
    value: String(value ?? ""),
    "aria-label": accessibilityLabel,
    onChange: (e) => {
      const raw = e.target.value;
      const match = options.find((o) => String(o.value) === raw);
      onChange?.(match ? match.value : raw);
    },
    style: [
      {
        color: colors.text,
        backgroundColor: colors.panel2,
        borderColor: colors.border,
        borderWidth,
        borderStyle: "solid",
        borderRadius: 10,
        paddingTop: 10,
        paddingBottom: 10,
        paddingLeft: 12,
        paddingRight: 12,
        fontSize: 15,
        fontFamily: "inherit",
        outlineStyle: "none",
        minWidth: 120,
      },
      style,
    ],
    children: options.map((o) =>
      createElement("option", { key: String(o.value), value: String(o.value), children: o.label })
    ),
  });
}
