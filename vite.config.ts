import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { offline } from "./tools/offline.mjs";

// Originals (XP*.EXE, RESOURCE/) live at the repo root and must never be served
// as part of the app bundle. The game loads only the extracted assets from
// `public/assets`, which Vite serves from the `public` dir automatically.
export default defineConfig({
  plugins: [react(), offline()],
  server: { port: 5173, open: true },
  build: { outDir: "dist", target: "es2022" },
});
