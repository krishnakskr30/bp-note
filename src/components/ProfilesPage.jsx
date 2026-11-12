import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import ProfileAvatar from "./ProfileAvatar.jsx";
import { GENDERS, ageParts, compressPhoto, todayIsoDate } from "../lib/profile.js";

export default function ProfilesPage({
  profiles,
  activeProfile,
  onSwitch,
  onAdd,
  onRename,
  onUpdate,
  onDelete,
}) {
  const { t } = useTranslation();
  const [newName, setNewName] = useState("");

  const add = () => {
    const name = newName.trim();
    if (!name) return;
    onAdd(name);
    setNewName("");
  };

  return (
    <>
      <section className="card">
        <h2>{t("profile.heading")}</h2>
        <p className="hint" style={{ marginTop: 0, marginBottom: 12 }}>
          {t("profile.pageHint")}
        </p>
        <ul className="profile-list">
          {profiles.map((p) => {
            const active = p.id === activeProfile.id;
            return (
              <li key={p.id} className={active ? "active" : ""}>
                <ProfileCard
                  profile={p}
                  active={active}
                  canDelete={profiles.length > 1}
                  onSwitch={() => onSwitch(p.id)}
                  onRename={(name) => onRename(p.id, name)}
                  onUpdate={(patch) => onUpdate(p.id, patch)}
                  onDelete={() => {
                    if (profiles.length <= 1) return;
                    if (confirm(t("profile.confirmDelete", { name: p.name }))) {
                      onDelete(p.id);
                    }
                  }}
                />
              </li>
            );
          })}
        </ul>
      </section>

      <section className="card">
        <h2>{t("profile.addHeading")}</h2>
        <div className="profile-add">
          <input
            type="text"
            placeholder={t("profile.newPlaceholder")}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") add();
            }}
          />
          <button type="button" onClick={add} disabled={!newName.trim()}>
            {t("actions.add")}
          </button>
        </div>
      </section>
    </>
  );
}

function ProfileCard({ profile, active, canDelete, onSwitch, onRename, onUpdate, onDelete }) {
  const { t } = useTranslation();
  const fileRef = useRef(null);
  const age = ageParts(profile.birthDate);
  const ageLabel = formatAge(age, t);

  const pickPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const photo = await compressPhoto(file);
      onUpdate({ photo });
    } catch (err) {
      alert(err.message || t("profile.photoError"));
    }
  };

  return (
    <div className="profile-card">
      <div className="profile-card-top">
        <div className="profile-photo">
          <button
            type="button"
            className="profile-photo-btn"
            onClick={() => fileRef.current?.click()}
            aria-label={t("profile.photo")}
            title={t("profile.photo")}
          >
            <ProfileAvatar profile={profile} size={56} />
          </button>
          {profile.photo ? (
            <button
              type="button"
              className="profile-photo-clear"
              onClick={() => onUpdate({ photo: "" })}
              aria-label={t("profile.photoRemove")}
              title={t("profile.photoRemove")}
            >
              ×
            </button>
          ) : null}
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={pickPhoto}
          />
        </div>

        <div className="profile-card-main">
          <div className="profile-card-name-row">
            <input
              type="text"
              aria-label={t("profile.rename")}
              defaultValue={profile.name}
              key={profile.id + profile.name}
              onBlur={(e) => {
                const val = e.target.value.trim();
                if (val && val !== profile.name) onRename(val);
                else e.target.value = profile.name;
              }}
            />
            {active ? (
              <span className="profile-current">{t("profile.active")}</span>
            ) : (
              <button type="button" className="secondary profile-switch-btn" onClick={onSwitch}>
                {t("profile.switch")}
              </button>
            )}
            <button
              type="button"
              className="row-btn"
              disabled={!canDelete}
              title={!canDelete ? t("profile.atLeastOne") : t("profile.deleteHint")}
              onClick={onDelete}
            >
              {t("actions.delete")}
            </button>
          </div>

          <div className="row profile-meta">
            <div>
              <label htmlFor={`gender-${profile.id}`}>{t("profile.gender")}</label>
              <select
                id={`gender-${profile.id}`}
                value={profile.gender || ""}
                onChange={(e) => onUpdate({ gender: e.target.value })}
              >
                <option value="">{t("profile.genderUnset")}</option>
                {GENDERS.map((g) => (
                  <option key={g} value={g}>{t(`profile.genders.${g}`)}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor={`dob-${profile.id}`}>{t("profile.birthDate")}</label>
              <input
                id={`dob-${profile.id}`}
                type="date"
                max={todayIsoDate()}
                value={profile.birthDate || ""}
                onChange={(e) => onUpdate({ birthDate: e.target.value })}
              />
            </div>
          </div>

          <div className="hint profile-age">
            {ageLabel || t("profile.ageHint")}
          </div>
        </div>
      </div>
    </div>
  );
}

function formatAge(age, t) {
  if (!age) return "";
  if (age.unit === "newborn") return t("profile.ageNewborn");
  if (age.unit === "months") {
    return age.count === 1 ? t("profile.ageMonth", { count: 1 }) : t("profile.ageMonths", { count: age.count });
  }
  return age.count === 1 ? t("profile.ageYear", { count: 1 }) : t("profile.ageYears", { count: age.count });
}
