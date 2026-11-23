import { useState } from "react";
import { FlatList, Modal, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../theme";
import Ionicons from "@expo/vector-icons/Ionicons";

/**
 * Dropdown replacement for iOS/Android: a button that opens a bottom sheet list.
 * options: [{ value, label }]
 */
export function Select({ value, options, onChange, placeholder = "Select…", style, accessibilityLabel }) {
  const { colors, borderWidth } = useTheme();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const current = options.find((o) => String(o.value) === String(value));

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [
          {
            backgroundColor: colors.panel2,
            borderColor: colors.control,
            borderWidth,
            borderRadius: 12,
            paddingVertical: 10,
            minHeight: 48,
            paddingHorizontal: 14,
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            opacity: pressed ? 0.8 : 1,
          },
          style,
        ]}
      >
        <Text style={{ color: current ? colors.text : colors.muted, fontSize: 16, flexShrink: 1 }} numberOfLines={1}>
          {current ? current.label : placeholder}
        </Text>
        <Ionicons name="chevron-down" size={18} color={colors.muted} style={{ marginLeft: "auto" }} accessibilityElementsHidden importantForAccessibility="no" />
      </Pressable>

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
              paddingBottom: insets.bottom + 8,
              maxHeight: "70%",
            }}
          >
            <FlatList
              data={options}
              keyExtractor={(o) => String(o.value)}
              contentContainerStyle={{ padding: 8 }}
              renderItem={({ item }) => {
                const selected = String(item.value) === String(value);
                return (
                  <Pressable
                    onPress={() => { setOpen(false); onChange?.(item.value); }}
                    style={({ pressed }) => ({
                      paddingVertical: 12,
                      paddingHorizontal: 14,
                      borderRadius: 10,
                      backgroundColor: selected ? colors.panel2 : pressed ? colors.panel2 : "transparent",
                      flexDirection: "row",
                      justifyContent: "space-between",
                    })}
                  >
                    <Text style={{ color: selected ? colors.accent : colors.text, fontSize: 16, fontWeight: selected ? "700" : "400" }}>
                      {item.label}
                    </Text>
                    {selected ? <Ionicons name="checkmark" size={20} color={colors.accent} accessibilityElementsHidden importantForAccessibility="no" /> : null}
                  </Pressable>
                );
              }}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}
