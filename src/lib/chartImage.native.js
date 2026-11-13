// iOS/Android: snapshot the chart view to PNG bytes with react-native-view-shot.
import { captureRef } from "react-native-view-shot";
import { b64ToBytes } from "./crypto.js";

export async function captureChartPng(viewRef) {
  try {
    if (!viewRef?.current) return null;
    const b64 = await captureRef(viewRef, { format: "png", quality: 1, result: "base64" });
    return b64 ? b64ToBytes(b64) : null;
  } catch {
    return null;
  }
}
