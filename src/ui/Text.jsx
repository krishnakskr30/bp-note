import { Text } from "react-native";
import { useTheme } from "../theme";

/**
 * Themed text. Variants mirror the old stylesheet:
 * body, muted, hint (12 muted), label (12 muted, form label), title (card h2),
 * h1, strong, small.
 */
export function T({ variant = "body", style, color, children, ...rest }) {
  const { colors } = useTheme();
  const base = { color: color || colors.text, fontSize: 15, lineHeight: 21 };
  const variants = {
    body: {},
    muted: { color: color || colors.muted },
    hint: { color: color || colors.muted, fontSize: 12, lineHeight: 17 },
    label: { color: color || colors.muted, fontSize: 12, lineHeight: 16, marginBottom: 4 },
    title: {
      color: color || colors.muted,
      fontSize: 13,
      lineHeight: 18,
      fontWeight: "700",
      textTransform: "uppercase",
      letterSpacing: 0.6,
      marginBottom: 12,
    },
    h1: { fontSize: 20, lineHeight: 26, fontWeight: "700", letterSpacing: 0.2 },
    strong: { fontWeight: "700" },
    small: { fontSize: 13, lineHeight: 18 },
    danger: { color: colors.danger, fontSize: 13, lineHeight: 18, fontWeight: "600" },
  };
  return (
    <Text style={[base, variants[variant] || null, style]} {...rest}>
      {children}
    </Text>
  );
}
