import { useState } from "react";
import { useTranslation } from "react-i18next";

export default function LockScreen({ mode, onSubmit, onErase, busy, errorCode }) {
  const { t } = useTranslation();
  const setup = mode === "setup";
  const [secret, setSecret] = useState("");
  const [confirmSecret, setConfirmSecret] = useState("");
  const [showErase, setShowErase] = useState(false);

  const mismatch = setup && confirmSecret.length > 0 && secret !== confirmSecret;
  const canSubmit = !busy && secret.length >= 4 && (!setup || secret === confirmSecret);

  const submit = (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    Promise.resolve(onSubmit(secret)).catch(() => {});
  };

  return (
    <div className="lock-screen">
      <form className="lock-card" onSubmit={submit}>
        <h1>{t("app.name")}</h1>
        <p className="lock-lead">
          {setup ? t("lock.setupLead") : t("lock.unlockLead")}
        </p>
        <label htmlFor="lock-secret">{t("lock.passcode")}</label>
        <input
          id="lock-secret"
          type="password"
          autoComplete={setup ? "new-password" : "current-password"}
          autoFocus
          value={secret}
          onChange={(e) => setSecret(e.target.value)}
          minLength={4}
          maxLength={64}
        />
        {setup && (
          <>
            <label htmlFor="lock-confirm">{t("lock.confirm")}</label>
            <input
              id="lock-confirm"
              type="password"
              autoComplete="new-password"
              value={confirmSecret}
              onChange={(e) => setConfirmSecret(e.target.value)}
              minLength={4}
              maxLength={64}
            />
          </>
        )}
        {mismatch && <div className="lock-error">{t("lock.mismatch")}</div>}
        {errorCode && !mismatch && (
          <div className="lock-error">{t(`lock.errors.${errorCode}`, { defaultValue: t("lock.errors.bad") })}</div>
        )}
        <p className="hint">{setup ? t("lock.setupHint") : t("lock.unlockHint")}</p>
        <button type="submit" className="log-save" disabled={!canSubmit}>
          {busy ? t("lock.working") : setup ? t("lock.create") : t("lock.unlock")}
        </button>
        {!setup && (
          <button
            type="button"
            className="secondary"
            onClick={() => setShowErase((v) => !v)}
          >
            {t("lock.forgot")}
          </button>
        )}
        {showErase && (
          <div className="lock-erase">
            <p className="hint">{t("lock.eraseWarn")}</p>
            <button
              type="button"
              className="danger"
              onClick={() => {
                if (window.confirm(t("lock.eraseConfirm"))) onErase();
              }}
            >
              {t("lock.erase")}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
