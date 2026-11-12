import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      devOptions: { enabled: false },
      includeAssets: [
        "favicon.ico",
        "icon.png",
        "apple-touch-icon-180x180.png",
      ],
      manifest: {
        name: "BP Note — Blood Pressure Tracker",
        short_name: "BP Note",
        description:
          "Log blood pressure, view trends, export CSV/PDF. Works offline.",
        theme_color: "#0c322f",
        background_color: "#0c322f",
        display: "standalone",
        start_url: "/",
        scope: "/",
        icons: [
          { src: "pwa-64x64.png",  sizes: "64x64",   type: "image/png" },
          { src: "pwa-192x192.png", sizes: "192x192", type: "image/png" },
          { src: "pwa-512x512.png", sizes: "512x512", type: "image/png" },
          {
            src: "maskable-icon-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,ico,woff2}"],
        navigateFallback: "/index.html",
      },
    }),
  ],
  server: { port: 5173, open: true },
});
