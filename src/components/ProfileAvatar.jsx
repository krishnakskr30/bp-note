import { Image, Text, View } from "react-native";
import { useTheme } from "../theme";

export default function ProfileAvatar({ profile, size = 40, style }) {
  const { colors } = useTheme();
  const letter = (profile?.name || "?").trim().charAt(0).toUpperCase() || "?";

  if (profile?.photo) {
    return (
      <Image
        source={{ uri: profile.photo }}
        style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.panel2 }, style]}
        accessibilityIgnoresInvertColors
      />
    );
  }
  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: profile?.color || colors.accent,
          alignItems: "center",
          justifyContent: "center",
        },
        style,
      ]}
      accessibilityElementsHidden
    >
      <Text style={{ color: "#fff", fontWeight: "700", fontSize: Math.round(size * 0.42), lineHeight: Math.round(size * 0.5) }}>
        {letter}
      </Text>
    </View>
  );
}
