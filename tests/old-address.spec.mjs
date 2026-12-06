import { existsSync, readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { test, expect } from "@playwright/test";

// The old address on GitHub Pages (https://ambik99.github.io/Uttar/) serves the
// repo root's index.html. It now only points Students to the new address. The
// test serves that file at its real address, so its localStorage is the one
// the old app used.

const OLD_ADDRESS = "https://ambik99.github.io/Uttar/";
const NEW_ADDRESS = "https://uttar.ambik99.workers.dev/uttar/";
const OLD_KEY_ENTRIES = [
  "uttar_universal_api_key",
  "uttar_gemini_key",
  "uttar_ai_provider",
  "uttar_ai_model",
  "uttar_custom_model",
];

const pointerPage = () => readFile(new URL("../index.html", import.meta.url), "utf8");

test.beforeEach(async ({ page }) => {
  const body = await pointerPage();
  await page.route("https://ambik99.github.io/**", (route) => route.fulfill({ contentType: "text/html", body }));
});

test("the old address points Students to the new one", async ({ page }) => {
  await page.goto(OLD_ADDRESS);
  await expect(page.getByRole("heading", { name: "Uttar has moved", level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open the new Uttar" })).toHaveAttribute("href", NEW_ADDRESS);
  await expect(page.getByText("saved papers and results don't move across")).toBeVisible();
});

test("the old address removes the API key the old app kept, and keeps the rest", async ({ page }) => {
  await page.goto(OLD_ADDRESS);
  await page.evaluate((keys) => {
    for (const key of keys) localStorage.setItem(key, "AIzaSyExampleExampleExampleExample12345");
    localStorage.setItem("uttar_saved_papers", "[]");
  }, OLD_KEY_ENTRIES);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Uttar has moved" })).toBeVisible();
  const remainingEntries = await page.evaluate(() => Object.keys(localStorage).sort());
  expect(remainingEntries).toEqual(["uttar_saved_papers"]);
});

test("the old address loads nothing from other sites and asks for no key", async ({ page }) => {
  const requests = [];
  page.on("request", (request) => requests.push(request.url()));
  await page.goto(OLD_ADDRESS);
  expect(requests).toEqual([OLD_ADDRESS]);
  await expect(page.getByRole("textbox")).toHaveCount(0);
  await expect(page.getByText(/paste/i)).toHaveCount(0);
});

test("no file in the repo asks for or stores an API key", () => {
  // The old app's key prompt, its key entries being written, and OpenRouter's
  // key prefix. Docs (which describe the old app) and this test are left out.
  const root = fileURLToPath(new URL("..", import.meta.url));
  const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { cwd: root, encoding: "utf8" })
    .split("\n")
    .filter((file) => /\.(html|astro|[cm]?[jt]sx?|json|jsonc)$/.test(file))
    .filter((file) => !file.startsWith("docs/") && file !== "tests/old-address.spec.mjs" && existsSync(join(root, file)));
  expect(files.length).toBeGreaterThan(0);
  const asks = /Set Universal AI Key|sk-or-|setItem\(\s*["'`]uttar_(universal_api_key|gemini_key)/;
  const offenders = files.filter((file) => asks.test(readFileSync(join(root, file), "utf8")));
  expect(offenders).toEqual([]);
});
