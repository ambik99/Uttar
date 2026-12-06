import { defineConfig, devices } from "@playwright/test";

const PORT = 4173;

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  reporter: "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    // The offline copy would serve stale files between runs; the tests that
    // check it (offline.spec.mjs, update-notice.spec.mjs) turn it back on.
    serviceWorkers: "block",
    trace: "retain-on-failure",
  },
  projects: [{ name: "desktop-chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `node scripts/serve.mjs ${PORT}`,
    url: `http://localhost:${PORT}/uttar/app/`,
    reuseExistingServer: true,
  },
});
