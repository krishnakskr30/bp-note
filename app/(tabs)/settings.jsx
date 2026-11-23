import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useTranslation } from "react-i18next";
import { useStore } from "../../src/store/StoreContext";
import { useTheme } from "../../src/theme";
import { Card, Field, Screen, Select, Spacer, T } from "../../src/ui";
import AppHeader from "../../src/components/AppHeader";
import ProfileAvatar from "../../src/components/ProfileAvatar";
import LanguagePicker from "../../src/components/LanguagePicker";
import ThemePicker from "../../src/components/ThemePicker";
import LockSettings from "../../src/components/LockSettings";
import Backup from "../../src/components/Backup";
import Reminders from "../../src/components/Reminders";

export default function SettingsScreen() {
  const { t } = useTranslation();
  const store = useStore();
  const router = useRouter();
  const { colors, borderWidth } = useTheme();
  const weightUnit = store.preferences?.weightUnit ?? "kg";

  return (
    <Screen header={<AppHeader subtitle={t("settings.heading")} />}>
      <Pressable
        onPress={() => router.push("/profiles")}
        accessibilityRole="button"
        style={({ pressed }) => ({
          flexDirection: "row", alignItems: "center", gap: 12,
          backgroundColor: colors.panel, borderColor: pressed ? colors.accent : colors.border, borderWidth, borderRadius: 14, padding: 16,
        })}
      >
        <ProfileAvatar profile={store.activeProfile} size={36} />
        <View style={{ flex: 1 }}>
          <T variant="hint">{t("nav.profiles")}</T>
          <T style={{ fontWeight: "700", fontSize: 17 }}>{store.activeProfile?.name}</T>
        </View>
        <T variant="small" color={colors.accent} style={{ fontWeight: "600" }}>{t("profile.manage")}</T>
        <Ionicons name="chevron-forward" size={20} color={colors.accent} accessibilityElementsHidden importantForAccessibility="no" />
      </Pressable>

      <Card title={t("settings.preferences")}>
        <LanguagePicker />
        <Spacer h={10} />
        <ThemePicker />
        <Spacer h={10} />
        <Field label={t("settings.weightUnit")} inline>
          <Select
            value={weightUnit}
            onChange={(v) => store.setWeightUnit(v)}
            options={[{ value: "kg", label: "kg" }, { value: "lb", label: "lb" }]}
            accessibilityLabel={t("settings.weightUnit")}
          />
        </Field>
      </Card>

      <LockSettings
        enabled={store.encryptionOn}
        onEnable={store.enableEncryption}
        onLock={store.lock}
        onChangePasscode={store.changePasscode}
        onDisable={store.disableEncryption}
        busy={store.vaultBusy}
      />
      <Backup />
      <Reminders
        reminders={store.reminders}
        onAdd={store.addReminder}
        onToggle={store.toggleReminder}
        onRemove={store.removeReminder}
      />
    </Screen>
  );
}
