import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { confirm } from "../lib/dialogs";
import { useTheme } from "../theme";
import { Button, Card, Field, Input, T } from "../ui";
import BrandMark from "./BrandMark";

export default function LockScreen({ mode = "locked", onSubmit, onErase, busy, errorCode }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const setup = mode === "setup";
  const [secret, setSecret] = useState("");
  const [confirmSecret, setConfirmSecret] = useState("");
  const [showErase, setShowErase] = useState(false);

  const mismatch = setup && confirmSecret.length > 0 && secret !== confirmSecret;
  const canSubmit = !busy && secret.length >= 4 && (!setup || secret === confirmSecret);

  const submit = () => {
    if (!canSubmit) return;
    Promise.resolve(onSubmit(secret)).catch(() => {});
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ flexGrow: 1, alignItems: "center", justifyContent: "center", padding: 16, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }}
      keyboardShouldPersistTaps="handled"
    >
      <Card style={{ width: "100%", maxWidth: 400, gap: 8 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 4 }}>
          <BrandMark size={32} />
          <T variant="h1" style={{ fontSize: 24, lineHeight: 30 }}>{t("app.name")}</T>
        </View>
        <T variant="muted" style={{ fontSize: 14, marginBottom: 8 }}>{setup ? t("lock.setupLead") : t("lock.unlockLead")}</T>
        <Field label={t("lock.passcode")}>
          <Input secureTextEntry autoFocus value={secret} onChangeText={setSecret} maxLength={64} onSubmit={submit}
            autoComplete={setup ? "new-password" : "current-password"} textContentType={setup ? "newPassword" : "password"} />
        </Field>
        {setup && (
          <Field label={t("lock.confirm")}>
            <Input secureTextEntry value={confirmSecret} onChangeText={setConfirmSecret} maxLength={64} onSubmit={submit} autoComplete="new-password" />
          </Field>
        )}
        {mismatch && <T variant="danger">{t("lock.mismatch")}</T>}
        {errorCode && !mismatch && (
          <T variant="danger">{t(`lock.errors.${errorCode}`, { defaultValue: t("lock.errors.bad") })}</T>
        )}
        <T variant="hint">{setup ? t("lock.setupHint") : t("lock.unlockHint")}</T>
        <Button big title={busy ? t("lock.working") : setup ? t("lock.create") : t("lock.unlock")} onPress={submit} disabled={!canSubmit} loading={busy} style={{ alignSelf: "stretch" }} />
        {!setup && (
          <Button variant="secondary" title={t("lock.forgot")} onPress={() => setShowErase((v) => !v)} style={{ alignSelf: "stretch" }} />
        )}
        {showErase && (
          <View style={{ marginTop: 8, gap: 8 }}>
            <T variant="hint">{t("lock.eraseWarn")}</T>
            <Button
              variant="danger"
              title={t("lock.erase")}
              style={{ alignSelf: "stretch" }}
              onPress={async () => {
                if (await confirm(t("lock.eraseConfirm"), { destructive: true, confirmText: t("lock.erase") })) onErase();
              }}
            />
          </View>
        )}
      </Card>
    </ScrollView>
  );
}
