import { test, expect } from "@playwright/test";
import { readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { APP, answerAndSubmitScience, readManifest, tab, waitForOfflineCopy } from "./helpers.mjs";

// Uttar as an installed app that works offline (#10): the offline copy
// (apps/app/src/sw.ts) keeps every app file on the device after one visit.

// Every file the built app is made of (dist/uttar/app/, from `npm test`), as
// URLs under /uttar/app/. The service worker script and the file list it
// reads to check for a new version (files.json) are left out: both are only
// ever read from the network.
async function appFiles() {
  const root = fileURLToPath(new URL("../dist/uttar/app/", import.meta.url));
  const entries = await readdir(root, { recursive: true, withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile() && !["sw.js", "files.json"].includes(entry.name))
    .map((entry) => {
      const relative = `${entry.parentPath}/${entry.name}`.slice(root.length).replaceAll("\\", "/");
      return `${APP}${relative.replace(/^\//, "")}`;
    });
}

const notesPanel = (page) => page.getByRole("tabpanel", { name: "Notes" });

test("installed, Uttar opens straight into /uttar/app/", async ({ page, request }) => {
  await page.goto(APP);
  const { manifest, installed } = await readManifest(page, request);
  expect(manifest).toMatchObject({ name: "Uttar", short_name: "Uttar", display: "standalone" });
  expect(installed).toEqual({ opens: APP, scope: APP, identity: APP });
});

test.describe("working offline", () => {
  // The offline copy is what these tests check, so let the service worker run.
  test.use({ serviceWorkers: "allow" });

  // One online visit, then the network goes off.
  test.beforeEach(async ({ page }) => {
    await page.goto(APP);
    await waitForOfflineCopy(page);
  });

  test("the offline copy looks after /uttar/app/ only", async ({ page }) => {
    const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
    expect(new URL(scope).pathname).toBe(APP);
  });

  test("Uttar opens with the network off after one visit", async ({ page, context }) => {
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole("tablist", { name: "Main" })).toBeVisible();
    await expect(page).toHaveTitle("Uttar");
    // The fonts come from the offline copy too.
    expect(await page.evaluate(() => document.fonts.ready.then(() => document.fonts.check('16px "Inter"')))).toBe(true);
  });

  test("every app file is available with the network off", async ({ page, context }) => {
    await context.setOffline(true);
    await page.reload();
    const missing = await page.evaluate(async (urls) => {
      const failed = [];
      for (const url of urls) {
        const response = await fetch(url).catch(() => null);
        if (!response || !response.ok) failed.push(url);
      }
      return failed;
    }, await appFiles());
    expect(missing).toEqual([]);
  });

  test("a Student can take an Offline Question Bank paper with the network off", async ({ page, context }) => {
    await context.setOffline(true);
    await page.reload();
    await answerAndSubmitScience(page);
    await expect(page.getByRole("heading", { name: "Scorecard" })).toBeVisible();

    // The Result is still there after reopening the app offline.
    await page.reload();
    await tab(page, "Results").click();
    await expect(page.getByRole("tabpanel", { name: "Results" })).not.toContainText("No Results yet.");
    await expect(page.getByRole("tabpanel", { name: "Results" })).toContainText("Science");
  });

  test("saved notes open after reopening the app with the network off", async ({ page, context }) => {
    await tab(page, "Notes").click();
    await notesPanel(page).getByRole("button", { name: "Science", exact: true }).click();
    await notesPanel(page).getByRole("button", { name: "Save this subject for offline" }).click();
    await expect(notesPanel(page).getByRole("button", { name: "Saved for offline ✓" })).toBeVisible();

    await context.setOffline(true);
    await page.reload();
    await tab(page, "Notes").click();
    await notesPanel(page).getByRole("button", { name: "Science", exact: true }).click();
    await expect(notesPanel(page)).toContainText("13 Chapters • 13 with notes");
    await notesPanel(page).getByRole("button", { name: "Ch 11: Electricity" }).click();
    await expect(notesPanel(page).getByRole("heading", { name: "Ohm's Law & V–I Characteristics", level: 3 })).toBeVisible();
  });

  test("answers from /uttar/api/ are never kept on the device", async ({ page, context }) => {
    const API = /\/uttar\/api\//;
    await context.route(API, (route) => route.fulfill({ contentType: "application/json", body: '{"ok":true}' }));
    const answered = await page.evaluate(async () => {
      const get = await fetch("/uttar/api/status");
      const post = await fetch("/uttar/api/paper", { method: "POST", body: "{}" });
      return [get.ok, post.ok];
    });
    expect(answered).toEqual([true, true]);

    const kept = await page.evaluate(async () => {
      const urls = [];
      for (const name of await caches.keys()) {
        for (const request of await (await caches.open(name)).keys()) urls.push(request.url);
      }
      return urls;
    });
    expect(kept.length).toBeGreaterThan(0);
    expect(kept.filter((url) => API.test(url))).toEqual([]);

    // Offline, the API is simply unreachable: nothing answers for it.
    await context.unroute(API);
    await context.setOffline(true);
    const offline = await page.evaluate(() => fetch("/uttar/api/status").then(() => "answered", () => "failed"));
    expect(offline).toBe("failed");
  });
});
