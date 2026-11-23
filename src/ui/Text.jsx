import { Text } from "react-native";
import { useTheme } from "../theme";

/**
 * Themed text. Base size is 16 so body copy stays readable for every age group.
 * body, muted, hint (13 muted), label (14 form label), title (card heading),
 * h1, strong, small.
 */
export function T({ variant = "body", style, color, children, ...rest }) {
  const { colors } = useTheme();
  const base = { color: color || colors.text, fontSize: 16, lineHeight: 24 };
  const variants = {
    body: {},
    muted: { color: color || colors.muted },
    hint: { color: color || colors.muted, fontSize: 13, lineHeight: 19 },
    label: { color: color || colors.text, fontSize: 14, lineHeight: 20, fontWeight: "600", marginBottom: 6 },
    title: { fontSize: 17, lineHeight: 24, fontWeight: "700", marginBottom: 12 },
    h1: { fontSize: 22, lineHeight: 28, fontWeight: "700" },
    strong: { fontWeight: "700" },
    small: { fontSize: 14, lineHeight: 20 },
    danger: { color: colors.danger, fontSize: 14, lineHeight: 20, fontWeight: "600" },
  };
  return (
    <Text style={[base, variants[variant] || null, style]} {...rest}>
      {children}
    </Text>
  );
}
