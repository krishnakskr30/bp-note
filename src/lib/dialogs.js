// Web implementation: native browser dialogs. See dialogs.native.js for iOS/Android.

export async function alert(message, title) {
  if (typeof window !== "undefined" && typeof window.alert === "function") {
    window.alert(title ? `${title}\n\n${message}` : message);
  }
}

export async function confirm(message, { title, confirmText, destructive } = {}) {
  if (typeof window !== "undefined" && typeof window.confirm === "function") {
    return window.confirm(title ? `${title}\n\n${message}` : message);
  }
  return false;
}
