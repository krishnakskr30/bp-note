import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const STUBS = {
  "expo-crypto": new URL("./stubs/expo-crypto.mjs", import.meta.url).href,
  "react-native": new URL("./stubs/react-native.mjs", import.meta.url).href,
  "expo-image-picker": new URL("./stubs/expo-image.mjs", import.meta.url).href,
  "expo-image-manipulator": new URL("./stubs/expo-image.mjs", import.meta.url).href,
};

export async function resolve(specifier, context, nextResolve) {
  if (STUBS[specifier]) return { url: STUBS[specifier], shortCircuit: true };
  if (specifier.startsWith("./") || specifier.startsWith("../")) {
    const hasExt = /\.[a-z]+$/i.test(specifier);
    if (!hasExt && context.parentURL) {
      const base = new URL(specifier, context.parentURL);
      const path = fileURLToPath(base);
      for (const ext of [".js", ".jsx", ".mjs"]) {
        if (existsSync(path + ext)) return nextResolve(specifier + ext, context);
      }
    }
  }
  return nextResolve(specifier, context);
}
