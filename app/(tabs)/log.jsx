import { useMemo } from "react";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useStore } from "../../src/store/StoreContext";
import { collectUsedTags } from "../../src/lib/tags.js";
import { Screen, useToast } from "../../src/ui";
import AppHeader from "../../src/components/AppHeader";
import ReadingForm from "../../src/components/ReadingForm";

export default function LogScreen() {
  const { t } = useTranslation();
  const store = useStore();
  const router = useRouter();
  const toast = useToast();
  const weightUnit = store.preferences?.weightUnit ?? "kg";
  const tagSuggestions = useMemo(() => collectUsedTags(store.readings), [store.readings]);

  return (
    <Screen header={<AppHeader subtitle={t("form.heading")} />}>
      <ReadingForm
        onAdd={async (item) => {
          try {
            await store.addReading(item);
            toast.show(t("form.saved"));
            router.navigate("/");
            return true;
          } catch (e) {
            toast.show(String(e?.message || e), { tone: "error" });
            return false;
          }
        }}
        defaultWeightUnit={weightUnit}
        tagSuggestions={tagSuggestions}
      />
    </Screen>
  );
}
