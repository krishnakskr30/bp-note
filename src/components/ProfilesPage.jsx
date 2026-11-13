import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { GENDERS, ageParts, pickProfilePhoto } from "../lib/profile.js";
import { alert, confirm } from "../lib/dialogs";
import { useTheme } from "../theme";
import { Button, Card, DateTimeField, Field, Input, Panel, Select, T, useResponsive } from "../ui";
import { dateFromIsoDate, isoDateFromDate } from "../ui/dateFormat";
import ProfileAvatar from "./ProfileAvatar";

export default function ProfilesPage({ profiles, activeProfile, onSwitch, onAdd, onRename, onUpdate, onDelete }) {
  const { t } = useTranslation();
  const [newName, setNewName] = useState("");
  const { narrow } = useResponsive();

  const add = () => {
    const name = newName.trim();
    if (!name) return;
    onAdd(name);
    setNewName("");
  };

  return (
    <>
      <Card title={t("profile.heading")}>
        <T variant="hint" style={{ marginTop: 0, marginBottom: 12 }}>{t("profile.pageHint")}</T>
        <View style={{ gap: 10 }}>
          {profiles.map((p) => (
            <ProfileCard
              key={p.id}
              profile={p}
              active={p.id === activeProfile?.id}
              canDelete={profiles.length > 1}
              onSwitch={() => onSwitch(p.id)}
              onRename={(name) => onRename(p.id, name)}
              onUpdate={(patch) => onUpdate(p.id, patch)}
              onDelete={async () => {
                if (profiles.length <= 1) return;
                if (await confirm(t("profile.confirmDelete", { name: p.name }), { destructive: true, confirmText: t("actions.delete") })) {
                  onDelete(p.id);
                }
              }}
            />
          ))}
        </View>
      </Card>

      <Card title={t("profile.addHeading")}>
        <View style={{ flexDirection: narrow ? "column" : "row", gap: 8 }}>
          <Input value={newName} onChangeText={setNewName} placeholder={t("profile.newPlaceholder")} onSubmit={add} style={{ flex: 1 }} />
          <Button title={t("actions.add")} onPress={add} disabled={!newName.trim()} />
        </View>
      </Card>
    </>
  );
}

function ProfileCard({ profile, active, canDelete, onSwitch, onRename, onUpdate, onDelete }) {
  const { t } = useTranslation();
  const { colors, borderWidth } = useTheme();
  const { twoColumns } = useResponsive();
  const [name, setName] = useState(profile.name);
  useEffect(() => setName(profile.name), [profile.name]);

  const age = ageParts(profile.birthDate);
  const ageLabel = formatAge(age, t);

  const commitName = () => {
    const val = name.trim();
    if (val && val !== profile.name) onRename(val);
    else setName(profile.name);
  };

  const pickPhoto = async () => {
    try {
      const photo = await pickProfilePhoto();
      if (photo) onUpdate({ photo });
    } catch (err) {
      await alert(err.message || t("profile.photoError"));
    }
  };

  const genderOptions = [{ value: "", label: t("profile.genderUnset") }, ...GENDERS.map((g) => ({ value: g, label: t(`profile.genders.${g}`) }))];
  const birth = dateFromIsoDate(profile.birthDate);

  return (
    <Panel style={{ borderColor: active ? colors.accent : colors.border, borderRadius: 12, gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
        <View>
          <Pressable onPress={pickPhoto} accessibilityRole="button" accessibilityLabel={t("profile.photo")}>
            <ProfileAvatar profile={profile} size={56} />
          </Pressable>
          {profile.photo ? (
            <Pressable
              onPress={() => onUpdate({ photo: "" })}
              accessibilityLabel={t("profile.photoRemove")}
              hitSlop={6}
              style={{
                position: "absolute", top: -4, right: -4, width: 20, height: 20, borderRadius: 10,
                backgroundColor: colors.panel, borderColor: colors.border, borderWidth,
                alignItems: "center", justifyContent: "center",
              }}
            >
              <Text style={{ color: colors.text, fontSize: 13, lineHeight: 15 }}>×</Text>
            </Pressable>
          ) : null}
        </View>

        <View style={{ flex: 1, gap: 8 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <Input
              value={name}
              onChangeText={setName}
              onBlur={commitName}
              onSubmit={commitName}
              accessibilityLabel={t("profile.rename")}
              style={{ flex: 1, minWidth: 140, backgroundColor: "transparent", borderStyle: "dashed", paddingVertical: 6, paddingHorizontal: 8, fontWeight: "600" }}
            />
            {active ? (
              <T variant="hint" style={{ color: colors.accent, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.3, fontSize: 11 }}>{t("profile.active")}</T>
            ) : (
              <Button variant="secondary" small title={t("profile.switch")} onPress={onSwitch} />
            )}
            <Button variant="row" title={t("actions.delete")} onPress={onDelete} disabled={!canDelete}
              accessibilityLabel={!canDelete ? t("profile.atLeastOne") : t("profile.deleteHint")} />
          </View>

          <View style={{ flexDirection: twoColumns ? "row" : "column", gap: 10 }}>
            <Field label={t("profile.gender")} style={{ flex: 1 }}>
              <Select value={profile.gender || ""} options={genderOptions} onChange={(v) => onUpdate({ gender: v })} accessibilityLabel={t("profile.gender")} />
            </Field>
            <Field label={t("profile.birthDate")} style={{ flex: 1 }}>
              <View style={{ flexDirection: "row", gap: 6, alignItems: "stretch" }}>
                <DateTimeField mode="date" value={birth || new Date(1990, 0, 1)} maximumDate={new Date()}
                  onChange={(d) => onUpdate({ birthDate: isoDateFromDate(d) })} style={{ flex: 1 }} accessibilityLabel={t("profile.birthDate")} />
                {birth ? <Button variant="row" title="×" onPress={() => onUpdate({ birthDate: "" })} accessibilityLabel={t("actions.clear")} /> : null}
              </View>
            </Field>
          </View>
          <T variant="hint">{ageLabel || t("profile.ageHint")}</T>
        </View>
      </View>
    </Panel>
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
