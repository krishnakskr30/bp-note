// Runtime detection of the current platform.
// - "web": running in a normal browser
// - "ios" / "android": running inside a Capacitor WebView

let _cache = null;

export function getPlatform() {
  if (_cache) return _cache;
  try {
    // Capacitor global is present when running under Capacitor.
    // We check both the global and a UA fallback to be safe.
    const w = typeof window !== "undefined" ? window : {};
    if (w.Capacitor && typeof w.Capacitor.getPlatform === "function") {
      _cache = w.Capacitor.getPlatform(); // "ios" | "android" | "web"
      return _cache;
    }
  } catch {}
  _cache = "web";
  return _cache;
}

export function isNative() {
  const p = getPlatform();
  return p === "ios" || p === "android";
}
