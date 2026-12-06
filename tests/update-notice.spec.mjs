import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname } from "node:path";
import { fileURLToPath } from "node:url";
import { APP, SCIENCE, startSciencePaper, submitAttempt, waitForOfflineCopy } from "./helpers.mjs";

// The Update Notice (#10): when a new version of Uttar is deployed, the
// offline copy downloads it in the background and the app offers Refresh. It
// never reloads by itself, and it waits until an Attempt is over.

// The app page as a new deployment would serve it: the same page with a
// different title, so a test can tell which version is open.
const NEW_TITLE = "Uttar (new version)";

const APP_PAGE = /\/uttar\/app\/(index\.html)?(\?.*)?$/;

// Simulates deploying a changed app: from now on the server answers the app
// page with its new version. The offline copy's background download goes
// through this route too.
async function deployNewVersion(context, title = NEW_TITLE) {
  await context.unroute(APP_PAGE);
  await context.route(APP_PAGE, async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace("<title>Uttar</title>", `<title>${title}</title>`);
    await route.fulfill({ response, body });
  });
}

// The Student switches to another app and comes back to Uttar.
async function returnToApp(page) {
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
}

// Counts the times the page loads again from now on.
function countReloads(page) {
  const count = { reloads: 0 };
  page.on("framenavigated", (frame) => {
    if (frame === page.mainFrame()) count.reloads++;
  });
  return count;
}

const updateNotice = (page) => page.getByRole("status").filter({ hasText: "New version available" });

test.describe("Update Notice", () => {
  // The offline copy is what notices a new deployment, so let it run.
  test.use({ serviceWorkers: "allow" });

  test.beforeEach(async ({ page }) => {
    await page.goto(APP);
    await waitForOfflineCopy(page);
  });

  test("a new deployment shows the notice without reloading the app", async ({ page, context }) => {
    const count = countReloads(page);
    await deployNewVersion(context);
    await returnToApp(page);

    await expect(updateNotice(page)).toBeVisible();
    await expect(updateNotice(page).getByRole("button", { name: "Refresh" })).toBeVisible();
    await page.waitForTimeout(500);
    expect(count.reloads).toBe(0);
    await expect(page).toHaveTitle("Uttar");
  });

  test("during an Attempt the notice waits and nothing reloads; it shows once the Attempt is submitted", async ({ page, context }) => {
    await startSciencePaper(page);
    await page.getByRole("radio", { name: SCIENCE.mcqRight }).check();
    const count = countReloads(page);

    await deployNewVersion(context);
    await returnToApp(page);
    // Give the background check time to download the new version.
    await expect.poll(() => page.evaluate(() => caches.has("uttar-next"))).toBe(true);
    await page.waitForTimeout(500);

    await expect(updateNotice(page)).toBeHidden();
    expect(count.reloads).toBe(0);
    await expect(page).toHaveTitle("Uttar");
    await expect(page.getByRole("heading", { name: "Question 1 of 5" })).toBeVisible();
    await expect(page.getByRole("radio", { name: SCIENCE.mcqRight })).toBeChecked();

    await submitAttempt(page);
    await expect(updateNotice(page)).toBeVisible();
    expect(count.reloads).toBe(0);
  });

  test("a notice held back during an Attempt shows once the Attempt is discarded", async ({ page, context }) => {
    await startSciencePaper(page);
    await deployNewVersion(context);
    await returnToApp(page);
    await expect.poll(() => page.evaluate(() => caches.has("uttar-next"))).toBe(true);
    await expect(updateNotice(page)).toBeHidden();

    await page.getByRole("button", { name: "Exit" }).click();
    await page.getByRole("button", { name: "Discard Attempt" }).click();
    await page.getByRole("dialog", { name: "Discard this Attempt?" }).getByRole("button", { name: "Discard Attempt" }).click();
    await expect(updateNotice(page)).toBeVisible();
  });

  test("choosing Refresh opens the new version", async ({ page, context }) => {
    await deployNewVersion(context);
    await returnToApp(page);

    await updateNotice(page).getByRole("button", { name: "Refresh" }).click();
    await expect(page).toHaveTitle(NEW_TITLE);
    await expect(updateNotice(page)).toBeHidden();
  });

  test("a version put away until Later stays away, and a newer one brings the notice back", async ({ page, context }) => {
    await deployNewVersion(context);
    await returnToApp(page);
    await updateNotice(page).getByRole("button", { name: "Later" }).click();
    await expect(updateNotice(page)).toBeHidden();
    await expect(page).toHaveTitle("Uttar");

    await returnToApp(page);
    await page.waitForTimeout(1500);
    await expect(updateNotice(page)).toBeHidden();

    await deployNewVersion(context, "Uttar (newer version)");
    await returnToApp(page);
    await expect(updateNotice(page)).toBeVisible();
    await updateNotice(page).getByRole("button", { name: "Refresh" }).click();
    await expect(page).toHaveTitle("Uttar (newer version)");
  });

  test("no notice when nothing new has been deployed", async ({ page }) => {
    await returnToApp(page);
    await page.reload();
    await returnToApp(page);
    // Give the background check time to finish.
    await page.waitForTimeout(1500);
    await expect(updateNotice(page)).toBeHidden();
  });

  test("the saved notes stay on the device when a new version takes over", async ({ page, context }) => {
    await page.evaluate(async () => {
      const notes = await caches.open("uttar-notes-v1");
      await notes.put("/uttar/notes/10-science/index.json", new Response("{}"));
    });
    await deployNewVersion(context);
    await returnToApp(page);
    await updateNotice(page).getByRole("button", { name: "Refresh" }).click();
    await expect(page).toHaveTitle(NEW_TITLE);

    const kept = await page.evaluate(async () => (await caches.open("uttar-notes-v1")).match("/uttar/notes/10-science/index.json"));
    expect(kept).toBeTruthy();
  });
});

// The built app's files (dist/uttar/app/, from `npm test`).
const builtFile = (name) => readFile(fileURLToPath(new URL(`../dist/uttar/app/${name}`, import.meta.url)));

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".woff2": "font/woff2", ".txt": "text/plain" };

// Serves dist/uttar/app/ at /uttar/app/, as Cloudflare does, with answers a
// test can change to simulate a deployment. Playwright's routes can't change
// sw.js (the browser fetches a service worker's script itself), so a real
// deployment needs a server whose files really change. Each server has its
// own address, so each test starts with its own offline copy.
async function startSite() {
  const changed = new Map();
  const server = createServer(async (req, res) => {
    let path = req.url.split("?")[0];
    if (path.endsWith("/")) path += "index.html";
    const inApp = path.startsWith(APP);
    const answer = changed.get(path) ?? { body: inApp ? await builtFile(path.slice(APP.length)).catch(() => null) : null };
    if (answer.body === null) {
      res.writeHead(404, { "content-type": "text/plain" });
      return res.end("Not found");
    }
    res.writeHead(200, { "content-type": TYPES[extname(path)] ?? "application/octet-stream", "cache-control": "no-cache" });
    res.end(answer.body);
  });
  await new Promise((done) => server.listen(0, "localhost", done));
  return { url: `http://localhost:${server.address().port}${APP}`, changed, close: () => new Promise((done) => server.close(done)) };
}

// Deploys a new build the way a real one differs: the build renames its
// hashed bundle, so the new app page loads assets/index-<new hash>.js and the
// old name is gone (404). Either the deployed file list (files.json, read by
// the open app's own check) or sw.js (installed by the browser as a new
// worker) names the new bundle, so each way of finding a new version is
// tested alone.
async function deployRenamedBuild(site, { foundBy }) {
  const page = (await builtFile("index.html")).toString();
  const oldBundle = page.match(/assets\/index-[\w-]+\.js/)[0];
  const newBundle = "assets/index-newbuild.js";
  const renamed = async (name) => (await builtFile(name)).toString().replaceAll(oldBundle, newBundle);

  const newPage = (await renamed("index.html")).replace("<title>Uttar</title>", `<title>${NEW_TITLE}</title>`);
  site.changed.set(`${APP}index.html`, { body: newPage });
  site.changed.set(`${APP}${oldBundle}`, { body: null });
  site.changed.set(`${APP}${newBundle}`, { body: await builtFile(oldBundle) });
  const names = foundBy === "app check" ? "files.json" : "sw.js";
  site.changed.set(`${APP}${names}`, { body: await renamed(names) });
}

// Holds back the offline copy's messages to the app, as if they arrived
// while the app was still starting. Listeners run in the order they were
// added, so this one is added before the app's. Returns a function that
// lets messages through again.
async function loseMessages(page) {
  await page.addInitScript(() => {
    window.__dropMessages = true;
    navigator.serviceWorker?.addEventListener("message", (event) => {
      if (window.__dropMessages) event.stopImmediatePropagation();
    });
  });
  await page.reload();
  return () => page.evaluate(() => (window.__dropMessages = false));
}

// A real deployment, served by a server whose files really change (see startSite).
test.describe("Update Notice after a real deployment", () => {
  test.use({ serviceWorkers: "allow" });
  let site;

  test.beforeEach(async ({ page }) => {
    site = await startSite();
    await page.goto(site.url);
    await waitForOfflineCopy(page);
  });
  test.afterEach(() => site.close());

  for (const foundBy of ["app check", "new worker"]) {
    test(`a deployment that renames the app's files is found by the ${foundBy} alone`, async ({ page }) => {
      await deployRenamedBuild(site, { foundBy });
      await returnToApp(page);
      await expect(updateNotice(page)).toBeVisible();
      await expect(page).toHaveTitle("Uttar");

      await updateNotice(page).getByRole("button", { name: "Refresh" }).click();
      await expect(page).toHaveTitle(NEW_TITLE);
      // The new version runs from its renamed bundle.
      await expect(page.getByRole("tablist", { name: "Main" })).toBeVisible();
      await expect(updateNotice(page)).toBeHidden();
    });
  }

  test("a notice missed while the app was starting is shown when the Student comes back", async ({ page }) => {
    const letMessagesThrough = await loseMessages(page);
    await deployRenamedBuild(site, { foundBy: "app check" });
    await returnToApp(page);
    // The new version is downloaded, but its message never reached the app.
    await expect.poll(() => page.evaluate(() => caches.has("uttar-next"))).toBe(true);
    await page.waitForTimeout(500);
    await expect(updateNotice(page)).toBeHidden();

    await letMessagesThrough();
    await returnToApp(page);
    await expect(updateNotice(page)).toBeVisible();
  });
});
