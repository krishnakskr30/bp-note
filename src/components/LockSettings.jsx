import { useState } from "react";
import { useTranslation } from "react-i18next";

export default function LockSettings({
  enabled,
  onEnable,
  onLock,
  onChangePasscode,
  onDisable,
  busy,
}) {
  const { t } = useTranslation();
  const [panel, setPanel] = useState(null);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errorCode, setErrorCode] = useState("");
  const [ok, setOk] = useState("");

  const reset = () => {
    setCurrent("");
    setNext("");
    setConfirm("");
    setErrorCode("");
  };

  const togglePanel = (name) => {
    setOk("");
    setErrorCode("");
    setPanel((cur) => (cur === name ? null : name));
    setCurrent("");
    setNext("");
    setConfirm("");
  };

  const mismatch = next.length > 0 && confirm.length > 0 && next !== confirm;

  const submitEnable = async (e) => {
    e.preventDefault();
    if (busy || next.length < 4 || next !== confirm) return;
    setErrorCode("");
    setOk("");
    try {
      await onEnable(next);
      reset();
      setPanel(null);
      setOk("on");
    } catch (err) {
      setErrorCode(err.code || "bad");
    }
  };

  const submitChange = async (e) => {
    e.preventDefault();
    if (busy || current.length < 4 || next.length < 4 || next !== confirm) return;
    setErrorCode("");
    setOk("");
    try {
      await onChangePasscode(current, next);
      reset();
      setPanel(null);
      setOk("changed");
    } catch (err) {
      setErrorCode(err.code || "bad");
    }
  };

  const submitDisable = async (e) => {
    e.preventDefault();
    if (busy || current.length < 4) return;
    if (!window.confirm(t("lock.turnOffConfirm"))) return;
    setErrorCode("");
    setOk("");
    try {
      await onDisable(current);
      reset();
      setPanel(null);
      setOk("off");
    } catch (err) {
      setErrorCode(err.code || "bad");
    }
  };

  return (
    <div className="card">
      <h2>{t("lock.settingsHeading")}</h2>
      <p className="hint" style={{ marginTop: 0 }}>
        {enabled ? t("lock.settingsHintOn") : t("lock.settingsHintOff")}
      </p>
      {ok === "on" && <p className="hint">{t("lock.turnedOn")}</p>}
      {ok === "off" && <p className="hint">{t("lock.turnedOff")}</p>}
      {ok === "changed" && <p className="hint">{t("lock.changed")}</p>}

      {!enabled && (
        <div className="actions">
          <button type="button" className="secondary" onClick={() => togglePanel("enable")}>
            {t("lock.turnOn")}
          </button>
        </div>
      )}

      {enabled && (
        <div className="actions">
          <button type="button" className="secondary" onClick={onLock}>
            {t("lock.lockNow")}
          </button>
          <button type="button" className="secondary" onClick={() => togglePanel("change")}>
            {t("lock.change")}
          </button>
          <button type="button" className="secondary" onClick={() => togglePanel("disable")}>
            {t("lock.turnOff")}
          </button>
        </div>
      )}

      {panel === "enable" && (
        <form className="lock-change" onSubmit={submitEnable}>
          <label htmlFor="new-pass">{t("lock.passcode")}</label>
          <input
            id="new-pass"
            type="password"
            autoComplete="new-password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
            minLength={4}
            maxLength={64}
          />
          <label htmlFor="new-pass2">{t("lock.confirm")}</label>
          <input
            id="new-pass2"
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            minLength={4}
            maxLength={64}
          />
          {mismatch && <div className="lock-error">{t("lock.mismatch")}</div>}
          {errorCode && (
            <div className="lock-error">{t(`lock.errors.${errorCode}`, { defaultValue: t("lock.errors.bad") })}</div>
          )}
          <p className="hint">{t("lock.setupHint")}</p>
          <button type="submit" disabled={busy || next.length < 4 || next !== confirm}>
            {busy ? t("lock.working") : t("lock.turnOn")}
          </button>
        </form>
      )}

      {panel === "change" && (
        <form className="lock-change" onSubmit={submitChange}>
          <label htmlFor="cur-pass">{t("lock.current")}</label>
          <input id="cur-pass" type="password" value={current} onChange={(e) => setCurrent(e.target.value)} />
          <label htmlFor="chg-pass">{t("lock.passcode")}</label>
          <input id="chg-pass" type="password" value={next} onChange={(e) => setNext(e.target.value)} minLength={4} />
          <label htmlFor="chg-pass2">{t("lock.confirm")}</label>
          <input id="chg-pass2" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} minLength={4} />
          {mismatch && <div className="lock-error">{t("lock.mismatch")}</div>}
          {errorCode && (
            <div className="lock-error">{t(`lock.errors.${errorCode}`, { defaultValue: t("lock.errors.bad") })}</div>
          )}
          <button type="submit" disabled={busy || current.length < 4 || next.length < 4 || next !== confirm}>
            {busy ? t("lock.working") : t("lock.savePasscode")}
          </button>
        </form>
      )}

      {panel === "disable" && (
        <form className="lock-change" onSubmit={submitDisable}>
          <p className="hint" style={{ marginTop: 0 }}>{t("lock.turnOffHint")}</p>
          <label htmlFor="off-pass">{t("lock.current")}</label>
          <input id="off-pass" type="password" value={current} onChange={(e) => setCurrent(e.target.value)} />
          {errorCode && (
            <div className="lock-error">{t(`lock.errors.${errorCode}`, { defaultValue: t("lock.errors.bad") })}</div>
          )}
          <button type="submit" disabled={busy || current.length < 4}>
            {busy ? t("lock.working") : t("lock.turnOff")}
          </button>
        </form>
      )}
    </div>
  );
}
