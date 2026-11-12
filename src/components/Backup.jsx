import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  configureBackup,
  disconnectBackup,
  getBackupMode,
  getBackupStatus,
  pauseBackup,
  resumeBackup,
  runBackupNow,
  shareBackupFile,
} from "../lib/backup.js";

const fmt = (ts) => (ts ? new Date(ts).toLocaleString() : "—");

export default function Backup() {
  const { t } = useTranslation();
  const mode = getBackupMode();
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const refresh = useCallback(async () => {
    setStatus(await getBackupStatus());
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  if (!status) {
    return (
      <section className="card" id="backup">
        <h2>{t("backup.heading")}</h2>
        <div className="notice">{t("backup.loading")}</div>
      </section>
    );
  }

  const setup = async () => {
    setBusy(true); setMsg(null);
    try {
      const cfg = await configureBackup();
      if (cfg) {
        const r = await runBackupNow();
        setMsg(resultMessage(t, r));
      } else {
        setMsg(t("backup.cancelled"));
      }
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
      if (mode === "fsa" && !status.fileName) {
        await setup();
        return;
      }
      const r = await runBackupNow();
      setMsg(resultMessage(t, r));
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
    if (!confirm(t("backup.confirmDisconnect"))) return;
    setBusy(true);
    await disconnectBackup();
    setMsg(t("backup.disconnected"));
    await refresh();
    setBusy(false);
  };

  const needsFsaSetup = mode === "fsa" && !status.fileName;
  const hint = mode === "native"
    ? t("backup.nativeHint")
    : mode === "download"
    ? t("backup.downloadHint")
    : t("backup.notConfigured");

  return (
    <section className="card" id="backup">
      <h2>{t("backup.heading")}</h2>
      <div className="notice">{hint}</div>

      {needsFsaSetup ? (
        <div className="actions">
          <button onClick={setup} disabled={busy}>{t("backup.setupBtn")}</button>
        </div>
      ) : (
        <>
          {(status.lastBackupAt || status.fileName) && (
            <div className="backup-status">
              <div><span className="k">{t("backup.file")}</span><code>{status.fileName || "—"}</code></div>
              <div><span className="k">{t("backup.status")}</span>{status.enabled ? t("backup.enabled") : t("backup.paused")}</div>
              <div><span className="k">{t("backup.lastBackup")}</span>{fmt(status.lastBackupAt)}</div>
              <div><span className="k">{t("backup.nextBackup")}</span>{fmt(status.nextDueAt)}</div>
              <div><span className="k">{t("backup.rowsWritten")}</span>{status.backedUpCount}</div>
              {mode === "fsa" && status.permissionState !== "granted" && (
                <div className="warn">{t("backup.permWarn")}</div>
              )}
            </div>
          )}
          <div className="actions">
            <button onClick={now} disabled={busy}>{t("backup.syncNow")}</button>
            {mode === "native" && status.lastBackupAt > 0 && (
              <button className="secondary" onClick={shareCopy} disabled={busy}>
                {t("backup.shareFile")}
              </button>
            )}
            {mode !== "download" && (
              <button className="secondary" onClick={toggle} disabled={busy}>
                {status.enabled ? t("actions.pause") : t("actions.resume")}
              </button>
            )}
            {mode === "fsa" && (
              <button className="danger" onClick={clear} disabled={busy}>{t("actions.disconnect")}</button>
            )}
          </div>
        </>
      )}

      {msg && <div className="hint" style={{ marginTop: 10 }}>{msg}</div>}
    </section>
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
