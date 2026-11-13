import { useState } from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { confirm } from "../lib/dialogs";
import { Button, Card, Field, Input, Row, T } from "../ui";

export default function LockSettings({ enabled, onEnable, onLock, onChangePasscode, onDisable, busy }) {
  const { t } = useTranslation();
  const [panel, setPanel] = useState(null);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirmValue, setConfirmValue] = useState("");
  const [errorCode, setErrorCode] = useState("");
  const [ok, setOk] = useState("");

  const reset = () => { setCurrent(""); setNext(""); setConfirmValue(""); setErrorCode(""); };
  const togglePanel = (name) => {
    setOk(""); setErrorCode("");
    setPanel((cur) => (cur === name ? null : name));
    setCurrent(""); setNext(""); setConfirmValue("");
  };

  const mismatch = next.length > 0 && confirmValue.length > 0 && next !== confirmValue;

  const run = async (guard, action, okCode) => {
    if (busy || !guard) return;
    setErrorCode(""); setOk("");
    try {
      await action();
      reset();
      setPanel(null);
      setOk(okCode);
    } catch (err) {
      setErrorCode(err.code || "bad");
    }
  };

  const submitEnable = () => run(next.length >= 4 && next === confirmValue, () => onEnable(next), "on");
  const submitChange = () => run(current.length >= 4 && next.length >= 4 && next === confirmValue, () => onChangePasscode(current, next), "changed");
  const submitDisable = async () => {
    if (busy || current.length < 4) return;
    if (!(await confirm(t("lock.turnOffConfirm"), { destructive: true, confirmText: t("lock.turnOff") }))) return;
    run(true, () => onDisable(current), "off");
  };

  const errorText = errorCode ? t(`lock.errors.${errorCode}`, { defaultValue: t("lock.errors.bad") }) : null;

  return (
    <Card title={t("lock.settingsHeading")}>
      <T variant="hint" style={{ marginTop: 0, marginBottom: 10 }}>{enabled ? t("lock.settingsHintOn") : t("lock.settingsHintOff")}</T>
      {ok === "on" && <T variant="hint" style={{ marginBottom: 8 }}>{t("lock.turnedOn")}</T>}
      {ok === "off" && <T variant="hint" style={{ marginBottom: 8 }}>{t("lock.turnedOff")}</T>}
      {ok === "changed" && <T variant="hint" style={{ marginBottom: 8 }}>{t("lock.changed")}</T>}

      {!enabled ? (
        <Row>
          <Button variant="secondary" title={t("lock.turnOn")} onPress={() => togglePanel("enable")} />
        </Row>
      ) : (
        <Row>
          <Button variant="secondary" title={t("lock.lockNow")} onPress={onLock} />
          <Button variant="secondary" title={t("lock.change")} onPress={() => togglePanel("change")} />
          <Button variant="secondary" title={t("lock.turnOff")} onPress={() => togglePanel("disable")} />
        </Row>
      )}

      {panel === "enable" && (
        <View style={{ gap: 6, marginTop: 12 }}>
          <Field label={t("lock.passcode")}>
            <Input secureTextEntry value={next} onChangeText={setNext} maxLength={64} autoComplete="new-password" />
          </Field>
          <Field label={t("lock.confirm")}>
            <Input secureTextEntry value={confirmValue} onChangeText={setConfirmValue} maxLength={64} autoComplete="new-password" onSubmit={submitEnable} />
          </Field>
          {mismatch && <T variant="danger">{t("lock.mismatch")}</T>}
          {errorText && <T variant="danger">{errorText}</T>}
          <T variant="hint">{t("lock.setupHint")}</T>
          <Button title={busy ? t("lock.working") : t("lock.turnOn")} onPress={submitEnable} disabled={busy || next.length < 4 || next !== confirmValue} loading={busy} />
        </View>
      )}

      {panel === "change" && (
        <View style={{ gap: 6, marginTop: 12 }}>
          <Field label={t("lock.current")}>
            <Input secureTextEntry value={current} onChangeText={setCurrent} maxLength={64} />
          </Field>
          <Field label={t("lock.passcode")}>
            <Input secureTextEntry value={next} onChangeText={setNext} maxLength={64} />
          </Field>
          <Field label={t("lock.confirm")}>
            <Input secureTextEntry value={confirmValue} onChangeText={setConfirmValue} maxLength={64} onSubmit={submitChange} />
          </Field>
          {mismatch && <T variant="danger">{t("lock.mismatch")}</T>}
          {errorText && <T variant="danger">{errorText}</T>}
          <Button title={busy ? t("lock.working") : t("lock.savePasscode")} onPress={submitChange}
            disabled={busy || current.length < 4 || next.length < 4 || next !== confirmValue} loading={busy} />
        </View>
      )}

      {panel === "disable" && (
        <View style={{ gap: 6, marginTop: 12 }}>
          <T variant="hint">{t("lock.turnOffHint")}</T>
          <Field label={t("lock.current")}>
            <Input secureTextEntry value={current} onChangeText={setCurrent} maxLength={64} onSubmit={submitDisable} />
          </Field>
          {errorText && <T variant="danger">{errorText}</T>}
          <Button title={busy ? t("lock.working") : t("lock.turnOff")} onPress={submitDisable} disabled={busy || current.length < 4} loading={busy} />
        </View>
      )}
    </Card>
  );
}
