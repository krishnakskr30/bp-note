import { Tabs } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../src/theme";

const icon = (name) => ({ color, size }) => <Ionicons name={name} size={size ?? 22} color={color} />;

export default function TabsLayout() {
  const { t } = useTranslation();
  const { colors, borderWidth } = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        lazy: false,
        sceneStyle: { backgroundColor: colors.bg },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.panel, borderTopColor: colors.border, borderTopWidth: borderWidth },
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600", letterSpacing: 0.2 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t("nav.home"), tabBarIcon: icon("home-outline") }} />
      <Tabs.Screen name="log" options={{ title: t("nav.log"), tabBarIcon: icon("add-circle-outline") }} />
      <Tabs.Screen name="history" options={{ title: t("nav.history"), tabBarIcon: icon("list-outline") }} />
      <Tabs.Screen name="settings" options={{ title: t("nav.settings"), tabBarIcon: icon("settings-outline") }} />
    </Tabs>
  );
}
