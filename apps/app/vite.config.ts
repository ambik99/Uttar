import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The app is served at /uttar/app/ (docs/adr/0004). scripts/assemble.mjs
// copies dist/ there.
export default defineConfig({
  base: "/uttar/app/",
  plugins: [react()],
  build: { outDir: "dist", emptyOutDir: true },
});
