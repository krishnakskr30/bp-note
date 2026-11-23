import { Pressable, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useTheme } from "../theme";
import { useStore } from "../store/StoreContext";
import { useResponsive } from "../ui/useResponsive";
import BrandMark from "./BrandMark";
import ProfileAvatar from "./ProfileAvatar";

/**
 * Fixed top bar: brand + current section, and the active profile chip
 * (tap → profiles page). `back` renders a back arrow instead of the chip.
 */
export default function AppHeader({ subtitle, back = false }) {
  const { colors, borderWidth } = useTheme();
  const insets = useSafeAreaInsets();
  const { narrow } = useResponsive();
  const router = useRouter();
  const { t } = useTranslation();
  const store = useStore();
  const profile = store.activeProfile;

  return (
    <View
      style={{
        paddingTop: insets.top + (narrow ? 12 : 16),
        paddingBottom: narrow ? 8 : 10,
        paddingHorizontal: narrow ? 12 : 20,
        backgroundColor: colors.bg,
        borderBottomColor: colors.border,
        borderBottomWidth: borderWidth,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flexShrink: 1 }}>
        {back ? (
          <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} accessibilityRole="button" accessibilityLabel="Back"
            style={({ pressed }) => ({ width: 44, height: 44, marginLeft: -10, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
            <Ionicons name="chevron-back" size={28} color={colors.accent} />
          </Pressable>
        ) : null}
        <BrandMark size={36} />
        <View style={{ flexShrink: 1 }}>
          <Text style={{ color: colors.text, fontSize: narrow ? 18 : 20, fontWeight: "700" }}>{t("app.name")}</Text>
          {subtitle ? <Text style={{ color: colors.muted, fontSize: 14 }}>{subtitle}</Text> : null}
        </View>
      </View>

      {!back && profile ? (
        <Pressable
          onPress={() => router.push("/profiles")}
          accessibilityRole="button"
          accessibilityLabel={t("profile.manage")}
          style={({ pressed }) => ({
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            backgroundColor: colors.panel2,
            borderColor: colors.border,
            borderWidth,
            borderRadius: 999,
            minHeight: 44,
            paddingVertical: 6,
            paddingLeft: 6,
            paddingRight: 12,
            maxWidth: "46%",
            opacity: pressed ? 0.8 : 1,
          })}
        >
          <ProfileAvatar profile={profile} size={28} />
          <Text numberOfLines={1} style={{ color: colors.text, fontWeight: "600", fontSize: 15, flexShrink: 1 }}>
            {profile.name}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
