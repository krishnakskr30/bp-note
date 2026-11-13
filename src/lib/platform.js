import { Platform } from "react-native";

export function getPlatform() {
  return Platform.OS; // "ios" | "android" | "web"
}

export function isNative() {
  return Platform.OS === "ios" || Platform.OS === "android";
}

export function isWeb() {
  return Platform.OS === "web";
}
