import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import {
  configureBackup, disconnectBackup, getBackupMode, getBackupStatus,
  pauseBackup, resumeBackup, runBackupNow, shareBackupFile,
} from "../lib/backup.js";
import { confirm } from "../lib/dialogs";
import { useTheme } from "../theme";
import { Button, Card, Notice, Panel, Row, T } from "../ui";

const fmt = (ts) => (ts ? new Date(ts).toLocaleString() : "—");

export default function Backup() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const mode = getBackupMode();
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const refresh = useCallback(async () => {
    try { setStatus(await getBackupStatus()); } catch { setStatus({ mode, enabled: false, fileName: null }); }
  }, [mode]);

  useEffect(() => { refresh(); }, [refresh]);

  if (!status) {
    return (
      <Card title={t("backup.heading")}>
        <Notice>{t("backup.loading")}</Notice>
      </Card>
    );
  }

  const setup = async () => {
    setBusy(true); setMsg(null);
    try {
      const cfg = await configureBackup();
      if (cfg) setMsg(resultMessage(t, await runBackupNow()));
      else setMsg(t("backup.cancelled"));
    } catch (e) {
      setMsg(`${t("backup.setupFailed")}: ${e.message || e}`);
    } finally {
      await refresh();
      setBusy(false);
    }
  };

  const now = async () => {
    setBusy(true); setMsg(null);
    try {
      if (mode === "fsa" && !status.fileName) { await setup(); return; }
      setMsg(resultMessage(t, await runBackupNow()));
    } catch (e) {
      setMsg(`${t("backup.failed")}: ${e.message || e}`);
    }
    await refresh();
    setBusy(false);
  };

  const shareCopy = async () => {
    setBusy(true); setMsg(null);
    const r = await shareBackupFile();
    if (r.ok) setMsg(t("backup.shared"));
    else if (r.reason !== "cancelled") setMsg(`${t("backup.failed")}: ${r.reason}`);
    setBusy(false);
  };

  const toggle = async () => {
    setBusy(true);
    if (status.enabled) await pauseBackup(); else await resumeBackup();
    await refresh();
    setBusy(false);
  };

  const clear = async () => {
    if (!(await confirm(t("backup.confirmDisconnect"), { destructive: true, confirmText: t("actions.disconnect") }))) return;
    setBusy(true);
    await disconnectBackup();
    setMsg(t("backup.disconnected"));
    await refresh();
    setBusy(false);
  };

  const needsFsaSetup = mode === "fsa" && !status.fileName;
  const hint = mode === "native" ? t("backup.nativeHint") : mode === "download" ? t("backup.downloadHint") : t("backup.notConfigured");

  const line = (k, v) => (
    <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
      <T variant="hint" style={{ width: 100, textTransform: "uppercase", letterSpacing: 0.5, fontSize: 11 }}>{k}</T>
      <T variant="small" style={{ flex: 1 }}>{v}</T>
    </View>
  );

  return (
    <Card title={t("backup.heading")}>
      <Notice>{hint}</Notice>

      {needsFsaSetup ? (
        <Row>
          <Button title={t("backup.setupBtn")} onPress={setup} disabled={busy} />
        </Row>
      ) : (
        <>
          {(status.lastBackupAt || status.fileName) && (
            <Panel style={{ gap: 6, marginBottom: 12 }}>
              {line(t("backup.file"), status.fileName || "—")}
              {line(t("backup.status"), status.enabled ? t("backup.enabled") : t("backup.paused"))}
              {line(t("backup.lastBackup"), fmt(status.lastBackupAt))}
              {line(t("backup.nextBackup"), fmt(status.nextDueAt))}
              {line(t("backup.rowsWritten"), String(status.backedUpCount ?? 0))}
              {mode === "fsa" && status.permissionState !== "granted" && (
                <T variant="hint" color={colors.warn}>{t("backup.permWarn")}</T>
              )}
            </Panel>
          )}
          <Row>
            <Button title={t("backup.syncNow")} onPress={now} disabled={busy} loading={busy} />
            {mode === "native" && status.lastBackupAt > 0 && (
              <Button variant="secondary" title={t("backup.shareFile")} onPress={shareCopy} disabled={busy} />
            )}
            {mode !== "download" && (
              <Button variant="secondary" title={status.enabled ? t("actions.pause") : t("actions.resume")} onPress={toggle} disabled={busy} />
            )}
            {mode === "fsa" && <Button variant="danger" title={t("actions.disconnect")} onPress={clear} disabled={busy} />}
          </Row>
        </>
      )}

      {msg ? <T variant="hint" style={{ marginTop: 10 }}>{msg}</T> : null}
    </Card>
  );
}

function resultMessage(t, r) {
  if (r.ok) {
    if (r.reason === "downloaded") return t("backup.downloaded", { count: r.wrote });
    if (r.wrote > 0) return t("backup.appended", { count: r.wrote });
    return t("backup.upToDate");
  }
  return `${t("backup.failed")}: ${describe(r.reason)}`;
}

function describe(reason) {
  switch (reason) {
    case "unsupported": return "not supported";
    case "disabled": return "paused";
    case "no-handle": return "no file configured";
    case "not-due": return "not due yet";
    case "permission-denied": return "permission denied";
    case "permission-required": return "permission required";
    case "no-new-data": return "no new readings";
    case "error": return "internal error";
    default: return reason || "unknown";
  }
}
