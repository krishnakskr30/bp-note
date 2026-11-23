import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../theme";

/**
 * Short, non-blocking confirmation ("Reading saved"). Announced to screen readers
 * via a polite live region and sits above the tab bar so it never covers controls.
 */
const ToastContext = createContext(null);
const DURATION_MS = 2800;

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const timer = useRef(null);

  const show = useCallback((message, { tone = "success" } = {}) => {
    clearTimeout(timer.current);
    setToast({ message, tone, id: Date.now() });
    timer.current = setTimeout(() => setToast(null), DURATION_MS);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);
  const value = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastView toast={toast} />
    </ToastContext.Provider>
  );
}

function ToastView({ toast }) {
  const { colors, borderWidth } = useTheme();
  const insets = useSafeAreaInsets();
  if (!toast) return null;
  const icon = toast.tone === "error" ? "alert-circle" : "checkmark-circle";
  const iconColor = toast.tone === "error" ? colors.danger : colors.accent2;
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, bottom: insets.bottom + 84, alignItems: "center", paddingHorizontal: 16 }}>
      <View
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        aria-live="polite"
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          maxWidth: 480,
          backgroundColor: colors.panel,
          borderColor: colors.border,
          borderWidth,
          borderRadius: 14,
          paddingVertical: 12,
          paddingHorizontal: 16,
          shadowColor: "#000",
          shadowOpacity: 0.18,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 4 },
          elevation: 6,
        }}
      >
        <Ionicons name={icon} size={22} color={iconColor} accessibilityElementsHidden importantForAccessibility="no" />
        <Text style={{ color: colors.text, fontSize: 16, fontWeight: "600", flexShrink: 1 }}>{toast.message}</Text>
      </View>
    </View>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx;
}
