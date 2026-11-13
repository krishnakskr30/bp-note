import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../theme";
import { useResponsive } from "./useResponsive";

/**
 * Page container: optional header slot, scrolling content centred at max 1100px.
 */
export function Screen({ header, children, bottomPadding = 24, scroll = true }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { narrow } = useResponsive();
  const padH = narrow ? 12 : 20;

  const content = (
    <View style={{ width: "100%", maxWidth: 1100, alignSelf: "center", paddingHorizontal: padH, paddingTop: 8, gap: narrow ? 12 : 16 }}>
      {children}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {header}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        {scroll ? (
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingBottom: bottomPadding + insets.bottom }}
            keyboardShouldPersistTaps="handled"
            contentInsetAdjustmentBehavior="never"
          >
            {content}
          </ScrollView>
        ) : (
          <View style={{ flex: 1 }}>{content}</View>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}
