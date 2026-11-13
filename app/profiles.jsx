import { useTranslation } from "react-i18next";
import { useStore } from "../src/store/StoreContext";
import { Screen } from "../src/ui";
import AppHeader from "../src/components/AppHeader";
import ProfilesPage from "../src/components/ProfilesPage";

export default function ProfilesScreen() {
  const { t } = useTranslation();
  const store = useStore();
  return (
    <Screen header={<AppHeader subtitle={t("nav.profiles")} back />}>
      <ProfilesPage
        profiles={store.profiles}
        activeProfile={store.activeProfile}
        onSwitch={store.setActiveProfile}
        onAdd={store.addProfile}
        onRename={store.renameProfile}
        onUpdate={store.updateProfile}
        onDelete={store.deleteProfile}
      />
    </Screen>
  );
}
