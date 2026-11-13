// iOS/Android: the previous Capacitor app kept its data inside a WebView, which
// a React Native app cannot read. Users move data across with CSV import.
export async function readLegacyData() {
  return null;
}
