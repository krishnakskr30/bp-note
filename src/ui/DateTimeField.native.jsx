import { useState } from "react";
import { Modal, Platform, Pressable, Text, View } from "react-native";
import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { useTheme } from "../theme";
import { Button } from "./Button";
import { formatDateTime } from "./dateFormat";

/**
 * iOS/Android date-time field. Tapping opens the platform picker.
 * props: mode ("datetime" | "date" | "time"), value (Date), onChange(Date), maximumDate
 */
export function DateTimeField({ mode = "datetime", value, onChange, maximumDate, style, accessibilityLabel }) {
  const { colors, borderWidth, resolved } = useTheme();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value || new Date());
  const current = value instanceof Date ? value : new Date();

  const openAndroid = () => {
    const base = new Date(current);
    const pickTime = (dateWithDay) => {
      DateTimePickerAndroid.open({
        value: dateWithDay,
        mode: "time",
        is24Hour: false,
        onChange: (ev, d) => {
          if (ev.type === "set" && d) onChange?.(d);
        },
      });
    };
    if (mode === "time") {
      pickTime(base);
      return;
    }
    DateTimePickerAndroid.open({
      value: base,
      mode: "date",
      maximumDate,
      onChange: (ev, d) => {
        if (ev.type !== "set" || !d) return;
        const merged = new Date(base);
        merged.setFullYear(d.getFullYear(), d.getMonth(), d.getDate());
        if (mode === "date") onChange?.(merged);
        else pickTime(merged);
      },
    });
  };

  const onPress = () => {
    if (Platform.OS === "android") openAndroid();
    else {
      setDraft(current);
      setOpen(true);
    }
  };

  return (
    <>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [
          {
            backgroundColor: colors.panel2,
            borderColor: colors.control,
            borderWidth,
            borderRadius: 10,
            paddingVertical: 10,
            minHeight: 48,
            paddingHorizontal: 12,
            opacity: pressed ? 0.8 : 1,
            justifyContent: "center",
          },
          style,
        ]}
      >
        <Text style={{ color: colors.text, fontSize: 16 }}>{formatDateTime(current, mode)}</Text>
      </Pressable>

      {Platform.OS === "ios" && (
        <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
          <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" }} onPress={() => setOpen(false)}>
            <Pressable
              onPress={() => {}}
              style={{
                backgroundColor: colors.panel,
                borderTopLeftRadius: 16,
                borderTopRightRadius: 16,
                borderColor: colors.border,
                borderWidth,
                padding: 12,
                paddingBottom: 28,
              }}
            >
              <View style={{ alignItems: "center" }}>
                <DateTimePicker
                  value={draft}
                  mode={mode}
                  display={mode === "time" ? "spinner" : "inline"}
                  maximumDate={maximumDate}
                  themeVariant={resolved === "light" ? "light" : "dark"}
                  accentColor={colors.accent}
                  onChange={(ev, d) => { if (d) setDraft(d); }}
                />
              </View>
              <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 8, marginTop: 8 }}>
                <Button variant="secondary" title="Cancel" onPress={() => setOpen(false)} />
                <Button title="Done" onPress={() => { setOpen(false); onChange?.(draft); }} />
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      )}
    </>
  );
}
