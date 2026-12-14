import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

const engine = fileURLToPath(new URL("../packages/engine/src/index.ts", import.meta.url));

export default defineConfig({
  base: "./", // works at a domain root and under /repo-name/ (GitHub Pages)
  plugins: [react()],
  resolve: { alias: { "@sm/engine": engine } },
  // the engine lives outside client/, so let the dev server read it
  server: { fs: { allow: [".."] } },
});
