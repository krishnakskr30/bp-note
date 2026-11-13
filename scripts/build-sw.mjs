// Generates dist/sw.js after `expo export -p web` so the site installs as a PWA
// and works offline (precache of the exported shell + runtime cache).
import { generateSW } from "workbox-build";
import { existsSync } from "node:fs";

const dist = new URL("../dist/", import.meta.url).pathname;
if (!existsSync(dist)) {
  console.error("dist/ not found. Run `npx expo export -p web` first.");
  process.exit(1);
}

const { count, size, warnings } = await generateSW({
  globDirectory: dist,
  globPatterns: ["**/*.{js,css,html,svg,png,ico,woff2,webmanifest,json}"],
  globIgnores: ["sw.js", "**/*.map"],
  swDest: `${dist}sw.js`,
  skipWaiting: true,
  clientsClaim: true,
  cleanupOutdatedCaches: true,
  navigateFallback: "/index.html",
  navigateFallbackDenylist: [/^\/_expo\//, /^\/api\//],
  maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
});
for (const w of warnings) console.warn(w);
console.log(`Service worker: precached ${count} files, ${(size / 1024 / 1024).toFixed(1)} MB.`);
