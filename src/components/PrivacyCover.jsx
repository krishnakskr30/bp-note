import { useEffect, useState } from "react";
import { AppState, Platform, View } from "react-native";
import { useTheme } from "../theme";
import BrandMark from "./BrandMark";

/**
 * iOS/Android take the app-switcher snapshot as the app leaves the foreground.
 * Cover the screen at that moment so health readings never appear in it.
 */
export default function PrivacyCover() {
  const { colors } = useTheme();
  const [covered, setCovered] = useState(false);

  useEffect(() => {
    if (Platform.OS === "web") return undefined;
    const sub = AppState.addEventListener("change", (state) => setCovered(state !== "active"));
    return () => sub.remove();
  }, []);

  if (!covered) return null;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.bg, alignItems: "center", justifyContent: "center" }}
    >
      <BrandMark size={72} />
    </View>
  );
}
