import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { currentPermission, ensureNotificationPermission } from "../lib/notifications.js";

export default function Reminders({ reminders, onAdd, onToggle, onRemove }) {
  const { t } = useTranslation();
  const [time, setTime] = useState("08:00");
  const [label, setLabel] = useState("");
  const [perm, setPerm] = useState(currentPermission());

  useEffect(() => {
    const iv = setInterval(() => setPerm(currentPermission()), 2000);
    return () => clearInterval(iv);
  }, []);

  const handleEnable = async () => {
    const p = await ensureNotificationPermission();
    setPerm(p);
  };

  const submit = (e) => {
    e.preventDefault();
    if (!time) return;
    onAdd({ time, label: label.trim() });
    setLabel("");
  };

  return (
    <section className="card">
      <h2>{t("reminders.heading")}</h2>

      {perm !== "granted" && (
        <div className="notice">
          <div>
            {perm === "unsupported"
              ? t("reminders.unsupported")
              : perm === "denied"
              ? t("reminders.denied")
              : t("reminders.prompt")}
          </div>
          {perm !== "unsupported" && perm !== "denied" && (
            <button type="button" onClick={handleEnable} style={{ marginTop: 8 }}>
              {t("reminders.enableBtn")}
            </button>
          )}
        </div>
      )}

      <form onSubmit={submit} className="reminder-form">
        <div className="row">
          <div>
            <label htmlFor="reminderTime">{t("reminders.time")}</label>
            <input
              id="reminderTime"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              required
            />
          </div>
          <div>
            <label htmlFor="reminderLabel">{t("reminders.labelOptional")}</label>
            <input
              id="reminderLabel"
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={t("reminders.labelPlaceholder")}
            />
          </div>
        </div>
        <div className="actions">
          <button type="submit">{t("reminders.addBtn")}</button>
        </div>
      </form>

      {reminders.length === 0 ? (
        <div className="empty" style={{ padding: "20px 0" }}>
          {t("reminders.empty")}
        </div>
      ) : (
        <ul className="reminder-list">
          {reminders
            .slice()
            .sort((a, b) => a.time.localeCompare(b.time))
            .map((r) => (
              <li key={r.id} className={r.enabled ? "" : "off"}>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={r.enabled}
                    onChange={() => onToggle(r.id)}
                  />
                  <span className="slider" />
                </label>
                <div className="reminder-info">
                  <div className="time">{r.time}</div>
                  {r.label && <div className="label">{r.label}</div>}
                </div>
                <button className="row-btn" onClick={() => onRemove(r.id)}>
                  {t("actions.delete")}
                </button>
              </li>
            ))}
        </ul>
      )}
      <div className="footer-note">{t("reminders.footer")}</div>
    </section>
  );
}
