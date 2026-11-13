import { Modal, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../theme";
import { useResponsive } from "./useResponsive";

/**
 * Bottom sheet (phones) / centred menu (wide screens) with a list of options.
 * options: [{ id, label, sub }]
 */
export function ActionSheet({ visible, title, options, onPick, onClose }) {
  const { colors, borderWidth } = useTheme();
  const insets = useSafeAreaInsets();
  const { narrow } = useResponsive();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: narrow ? "flex-end" : "center", alignItems: "center" }}
        onPress={onClose}
      >
        <Pressable
          onPress={() => {}}
          style={{
            width: narrow ? "100%" : 360,
            backgroundColor: colors.panel,
            borderRadius: 16,
            borderBottomLeftRadius: narrow ? 0 : 16,
            borderBottomRightRadius: narrow ? 0 : 16,
            borderColor: colors.border,
            borderWidth,
            padding: 8,
            paddingBottom: narrow ? insets.bottom + 8 : 8,
          }}
        >
          {title ? (
            <Text style={{ color: colors.muted, fontSize: 12, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.6, padding: 10 }}>
              {title}
            </Text>
          ) : null}
          {options.map((o) => (
            <Pressable
              key={o.id}
              onPress={() => onPick(o.id)}
              accessibilityRole="menuitem"
              style={({ pressed }) => ({
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                paddingVertical: 12,
                paddingHorizontal: 12,
                borderRadius: 10,
                backgroundColor: pressed ? colors.panel2 : "transparent",
              })}
            >
              <Text style={{ color: colors.text, fontSize: 15, fontWeight: "500" }}>{o.label}</Text>
              {o.sub ? <Text style={{ color: colors.muted, fontSize: 12 }}>{o.sub}</Text> : null}
            </Pressable>
          ))}
          <View style={{ height: 4 }} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}
