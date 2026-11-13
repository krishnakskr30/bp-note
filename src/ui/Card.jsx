import { View } from "react-native";
import { useTheme } from "../theme";
import { useResponsive } from "./useResponsive";
import { T } from "./Text";

export function Card({ title, children, style, padded = true }) {
  const { colors, borderWidth } = useTheme();
  const { narrow } = useResponsive();
  return (
    <View
      style={[
        {
          backgroundColor: colors.panel,
          borderColor: colors.border,
          borderWidth,
          borderRadius: 14,
          padding: padded ? (narrow ? 14 : 18) : 0,
          overflow: "hidden",
        },
        style,
      ]}
    >
      {title ? <T variant="title">{title}</T> : null}
      {children}
    </View>
  );
}

/** Subtle inner panel (panel-2 background). */
export function Panel({ children, style }) {
  const { colors, borderWidth } = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: colors.panel2,
          borderColor: colors.border,
          borderWidth,
          borderRadius: 10,
          padding: 12,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Notice({ children, style }) {
  const { colors } = useTheme();
  return (
    <Panel style={[{ marginBottom: 12 }, style]}>
      {typeof children === "string" ? <T variant="small" color={colors.muted}>{children}</T> : children}
    </Panel>
  );
}

export function Row({ children, style, gap = 8, wrap = true, align = "center" }) {
  return (
    <View style={[{ flexDirection: "row", flexWrap: wrap ? "wrap" : "nowrap", alignItems: align, gap }, style]}>
      {children}
    </View>
  );
}

export function Spacer({ h = 8 }) {
  return <View style={{ height: h }} />;
}
