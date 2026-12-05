import { defineConfig } from "vitest/config";

// Unit tests for the shared content (packages/content), the app's own logic
// (apps/app/src) and the Worker.
// Browser tests are Playwright's (tests/*.spec.mjs).
export default defineConfig({
  test: {
    include: ["packages/*/src/**/*.test.ts", "apps/*/src/**/*.test.ts", "worker/src/**/*.test.ts"],
    environment: "node",
  },
});
