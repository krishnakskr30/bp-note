import { Tabs } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../../src/theme";

// Outline when idle, filled when selected: shape (not only colour) marks the current tab.
const icon = (name) => ({ color, focused }) => <Ionicons name={focused ? name : `${name}-outline`} size={24} color={color} />;

export default function TabsLayout() {
  const { t } = useTranslation();
  const { colors, borderWidth } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        lazy: false,
        sceneStyle: { backgroundColor: colors.bg },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          backgroundColor: colors.panel, borderTopColor: colors.border, borderTopWidth: borderWidth,
          height: 72 + insets.bottom, paddingTop: 6, paddingBottom: 10 + insets.bottom,
        },
        tabBarLabelStyle: { fontSize: 12, lineHeight: 16, fontWeight: "600" },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t("nav.home"), tabBarIcon: icon("home") }} />
      <Tabs.Screen name="log" options={{ title: t("nav.log"), tabBarIcon: icon("add-circle") }} />
      <Tabs.Screen name="history" options={{ title: t("nav.history"), tabBarIcon: icon("list") }} />
      <Tabs.Screen name="settings" options={{ title: t("nav.settings"), tabBarIcon: icon("settings") }} />
    </Tabs>
  );
}
