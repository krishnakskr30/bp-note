import { useEffect, useState } from "react";
import { Switch, View } from "react-native";
import { useTranslation } from "react-i18next";
import { ensureNotificationPermission, getPermissionState, SUPPORTS_BACKGROUND } from "../lib/notifications";
import { useTheme } from "../theme";
import { Button, Card, DateTimeField, Field, Input, Notice, Panel, T, useResponsive } from "../ui";
import { dateFromTimeString, timeStringFromDate } from "../ui/dateFormat";

export default function Reminders({ reminders, onAdd, onToggle, onRemove }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { twoColumns } = useResponsive();
  const [time, setTime] = useState(() => dateFromTimeString("08:00"));
  const [label, setLabel] = useState("");
  const [perm, setPerm] = useState("default");

  useEffect(() => {
    let alive = true;
    const refresh = () => getPermissionState().then((p) => alive && setPerm(p)).catch(() => {});
    refresh();
    const iv = setInterval(refresh, 4000);
    return () => { alive = false; clearInterval(iv); };
  }, []);

  const handleEnable = async () => setPerm(await ensureNotificationPermission());

  const submit = () => {
    if (!time) return;
    onAdd({ time: timeStringFromDate(time), label: label.trim() });
    setLabel("");
  };

  return (
    <Card title={t("reminders.heading")}>
      {perm !== "granted" && (
        <Notice>
          <T variant="small" color={colors.muted}>
            {perm === "unsupported" ? t("reminders.unsupported") : perm === "denied" ? t("reminders.denied") : t("reminders.prompt")}
          </T>
          {perm !== "unsupported" && perm !== "denied" && (
            <Button title={t("reminders.enableBtn")} onPress={handleEnable} style={{ marginTop: 8 }} />
          )}
        </Notice>
      )}

      <View style={{ flexDirection: twoColumns ? "row" : "column", gap: 10, marginBottom: 10 }}>
        <Field label={t("reminders.time")} style={{ flex: 1 }}>
          <DateTimeField mode="time" value={time} onChange={setTime} accessibilityLabel={t("reminders.time")} />
        </Field>
        <Field label={t("reminders.labelOptional")} style={{ flex: 1 }}>
          <Input value={label} onChangeText={setLabel} placeholder={t("reminders.labelPlaceholder")} onSubmit={submit} />
        </Field>
      </View>
      <Button title={t("reminders.addBtn")} onPress={submit} />

      {reminders.length === 0 ? (
        <T variant="muted" style={{ textAlign: "center", paddingVertical: 20, fontSize: 14 }}>{t("reminders.empty")}</T>
      ) : (
        <View style={{ gap: 8, marginTop: 12 }}>
          {reminders
            .slice()
            .sort((a, b) => a.time.localeCompare(b.time))
            .map((r) => (
              <Panel key={r.id} style={{ flexDirection: "row", alignItems: "center", gap: 12, opacity: r.enabled ? 1 : 0.55, paddingVertical: 8 }}>
                <Switch
                  value={!!r.enabled}
                  onValueChange={() => onToggle(r.id)}
                  trackColor={{ true: colors.accent, false: colors.border }}
                  thumbColor="#ffffff"
                  accessibilityLabel={r.label || r.time}
                />
                <View style={{ flex: 1 }}>
                  <T style={{ fontWeight: "700" }}>{r.time}</T>
                  {r.label ? <T variant="hint">{r.label}</T> : null}
                </View>
                <Button variant="row" title={t("actions.delete")} onPress={() => onRemove(r.id)} />
              </Panel>
            ))}
        </View>
      )}
      <T variant="hint" style={{ marginTop: 8 }}>
        {SUPPORTS_BACKGROUND ? t("reminders.footerNative") : t("reminders.footer")}
      </T>
    </Card>
  );
}
