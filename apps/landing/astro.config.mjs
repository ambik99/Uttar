import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

// The Landing Page is served at /uttar/ (docs/adr/0004). Static output, styles
// inlined. scripts/assemble.mjs copies dist/ there.
export default defineConfig({
  base: "/uttar/",
  output: "static",
  build: { inlineStylesheets: "always" },
  vite: { plugins: [tailwindcss()] },
});
