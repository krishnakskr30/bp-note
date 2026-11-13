// Stubs for native-only picker/manipulator modules (not exercised by unit tests).
export async function launchImageLibraryAsync() { return { canceled: true, assets: null }; }
export const ImageManipulator = { manipulate() { throw new Error("not available in tests"); } };
export const SaveFormat = { JPEG: "jpeg", PNG: "png" };
