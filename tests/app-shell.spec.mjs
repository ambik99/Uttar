import { test, expect } from "@playwright/test";

// The app shell: the Practice, Notes and Results tabs, the light and dark
// theme, About, and the self-hosted fonts.

const APP = "/uttar/app/";

// Page backgrounds, as DESIGN.md and tokens.css define them.
const BACKGROUND = { light: "rgb(246, 244, 239)", dark: "rgb(17, 19, 24)" };

const darkTheme = (page) => page.getByRole("button", { name: "Dark theme" });
const background = (page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
const sideways = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const isLocal = (url) => ["localhost", "127.0.0.1"].includes(new URL(url).hostname);

test.describe("on a phone 360px wide", () => {
  test.use({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true });

  test("the tabs sit at the bottom of the screen and nothing scrolls sideways", async ({ page }) => {
    await page.goto(APP);
    const tabs = page.getByRole("tablist", { name: "Sections" });
    await expect(tabs.getByRole("tab")).toHaveText(["Practice", "Notes", "Results"]);

    const box = await tabs.boundingBox();
    expect(box.y + box.height).toBeGreaterThan(780 - 4);
    expect(box.width).toBeGreaterThanOrEqual(360 - 1);

    for (const name of ["Practice", "Notes", "Results"]) {
      await tabs.getByRole("tab", { name }).click();
      await expect(tabs.getByRole("tab", { name })).toHaveAttribute("aria-selected", "true");
      expect(await sideways(page)).toBe(0);
    }
  });

  test("About fits on the screen", async ({ page }) => {
    await page.goto(APP);
    await page.getByRole("button", { name: "About" }).click();
    await expect(page.getByRole("dialog", { name: "About Uttar" })).toBeVisible();
    expect(await sideways(page)).toBe(0);
  });
});

test.describe("on a desktop", () => {
  test("the tabs are in the top bar, and each opens its own section", async ({ page }) => {
    await page.goto(APP);
    const tabs = page.getByRole("banner").getByRole("tablist", { name: "Sections" });
    await expect(tabs.getByRole("tab")).toHaveText(["Practice", "Notes", "Results"]);
    const box = await tabs.boundingBox();
    expect(box.y).toBeLessThan(100);

    await expect(page.getByRole("tabpanel", { name: "Practice" })).toBeVisible();
    await tabs.getByRole("tab", { name: "Results" }).click();
    await expect(page.getByRole("tabpanel", { name: "Results" })).toBeVisible();
    await expect(page.getByRole("tabpanel", { name: "Practice" })).toBeHidden();
    expect(await sideways(page)).toBe(0);
  });
});

test("About says Uttar is not affiliated with CBSE or NCERT", async ({ page }) => {
  await page.goto(APP);
  await page.getByRole("button", { name: "About" }).click();
  const about = page.getByRole("dialog", { name: "About Uttar" });
  await expect(about).toContainText("Not affiliated with CBSE or NCERT");
  await about.getByRole("button", { name: "Close" }).click();
  await expect(about).toBeHidden();
});

test.describe("the theme", () => {
  test("follows a device set to dark", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto(APP);
    await expect(darkTheme(page)).toHaveAttribute("aria-pressed", "true");
    expect(await background(page)).toBe(BACKGROUND.dark);
  });

  test("a chosen theme is remembered after a reload", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto(APP);
    await expect(darkTheme(page)).toHaveAttribute("aria-pressed", "false");
    expect(await background(page)).toBe(BACKGROUND.light);

    await darkTheme(page).click();
    await expect(darkTheme(page)).toHaveAttribute("aria-pressed", "true");
    expect(await background(page)).toBe(BACKGROUND.dark);

    await page.reload();
    await expect(darkTheme(page)).toHaveAttribute("aria-pressed", "true");
    expect(await background(page)).toBe(BACKGROUND.dark);

    // A chosen theme no longer follows the device.
    await page.emulateMedia({ colorScheme: "light" });
    expect(await background(page)).toBe(BACKGROUND.dark);
  });

  test("the chosen theme shows from the first paint, with no flash of the other", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto(APP);
    await darkTheme(page).click();
    await page.addInitScript(() => {
      document.addEventListener("DOMContentLoaded", () => {
        window.__firstBackground = getComputedStyle(document.body).backgroundColor;
      });
    });
    await page.reload();
    expect(await page.evaluate(() => window.__firstBackground)).toBe(BACKGROUND.dark);
  });
});

test("Hindi, Sanskrit and Bengali text uses the self-hosted fonts with other sites blocked", async ({ page, context }) => {
  await context.route((url) => !isLocal(url.href), (route) => route.abort());
  await page.goto(APP);
  await page.getByRole("tab", { name: "Notes" }).click();
  const notes = page.getByRole("tabpanel", { name: "Notes" });

  for (const sample of ["हिन्दी", "संस्कृतम्", "বাংলা"]) {
    const text = notes.getByText(sample, { exact: true });
    await expect(text).toBeVisible();
    const family = await text.evaluate((el) => getComputedStyle(el).fontFamily);
    expect(family).toContain("Noto Sans Devanagari");
    expect(family).toContain("Noto Sans Bengali");
  }

  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family.replace(/"/g, ""));
  });
  expect(loaded).toEqual(expect.arrayContaining(["Inter", "Noto Sans Devanagari", "Noto Sans Bengali"]));
});

test("opening the app requests nothing from any other site", async ({ page }) => {
  const elsewhere = [];
  page.on("request", (request) => {
    if (!isLocal(request.url()) && !request.url().startsWith("data:")) elsewhere.push(request.url());
  });
  await page.goto(APP);
  await page.getByRole("tab", { name: "Notes" }).click();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForLoadState("networkidle");
  expect(elsewhere).toEqual([]);
});

test("the app has its उ icon and install manifest", async ({ page, request }) => {
  await page.goto(APP);
  const manifestHref = await page.locator('link[rel="manifest"]').getAttribute("href");
  const manifest = await (await request.get(new URL(manifestHref, page.url()).href)).json();
  expect(manifest.name).toBe("Uttar");
  for (const icon of manifest.icons) {
    const response = await request.get(new URL(icon.src, new URL(manifestHref, page.url())).href);
    expect(response.headers()["content-type"]).toBe("image/png");
  }
});
