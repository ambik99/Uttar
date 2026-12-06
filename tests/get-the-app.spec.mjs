import { test, expect } from "@playwright/test";
import { APP, startSciencePaper } from "./helpers.mjs";

// Get the App (#10) behaves differently on each kind of device. The
// browser's own install prompt can't be opened in a test, so these tests
// stand in a prompt that records being shown, the way Chrome and Edge offer one.
async function offerInstallPrompt(page, outcome = "accepted") {
  await page.evaluate((choice) => {
    window.__installPromptShown = 0;
    const event = new Event("beforeinstallprompt", { cancelable: true });
    event.prompt = async () => {
      window.__installPromptShown += 1;
    };
    event.userChoice = Promise.resolve({ outcome: choice, platform: "web" });
    window.dispatchEvent(event);
  }, outcome);
}

const installPromptsShown = (page) => page.evaluate(() => window.__installPromptShown);
const getTheApp = (page) => page.getByRole("button", { name: "Get the App", exact: true });

test.describe("desktop Chrome or Edge, with an install prompt", () => {
  test("Get the App opens the browser's install prompt", async ({ page }) => {
    await page.goto(APP);
    await offerInstallPrompt(page);

    await getTheApp(page).click();

    expect(await installPromptsShown(page)).toBe(1);
    await expect(page.getByRole("dialog")).toBeHidden();
  });

  test("Get the App gives way to the exam controls during an Attempt", async ({ page }) => {
    await startSciencePaper(page);
    await expect(getTheApp(page)).toBeHidden();
  });
});

// A phone: narrow viewport, touch, mobile browser.
const phone = { viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true };

test.describe("Android Chrome, with an install prompt", () => {
  test.use({
    ...phone,
    userAgent:
      "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36",
  });

  test("Get the App in the top bar opens the browser's install prompt, and nothing scrolls sideways", async ({ page }) => {
    await page.goto(APP);
    await offerInstallPrompt(page);
    const sideways = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(sideways).toBe(0);

    await getTheApp(page).tap();

    expect(await installPromptsShown(page)).toBe(1);
    await expect(page.getByRole("dialog")).toBeHidden();
  });
});

test.describe("iPhone Safari", () => {
  test.use({
    ...phone,
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  });

  test("Get the App shows the two steps to add Uttar to the Home Screen", async ({ page }) => {
    await page.goto(APP);

    await getTheApp(page).tap();

    const guide = page.getByRole("dialog", { name: "Add Uttar to your Home Screen" });
    await expect(guide).toBeVisible();
    const steps = guide.getByRole("listitem");
    await expect(steps).toHaveCount(2);
    await expect(steps.nth(0)).toContainText("Share");
    await expect(steps.nth(0).getByRole("img", { name: "Share button" })).toBeVisible();
    await expect(steps.nth(1)).toContainText("Add to Home Screen");
    await expect(steps.nth(1).getByRole("img", { name: "Add to Home Screen" })).toBeVisible();
    await expect(guide).not.toContainText("Download");

    await guide.getByRole("button", { name: "Got it" }).tap();
    await expect(guide).toBeHidden();
  });
});

test.describe("a browser that can't install apps", () => {
  test.use({ userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:132.0) Gecko/20100101 Firefox/132.0" });

  test("Get the App suggests Chrome or Safari, and the app keeps working here", async ({ page }) => {
    await page.goto(APP);

    await getTheApp(page).click();

    const hint = page.getByRole("dialog", { name: "Get the App in Chrome or Safari" });
    await expect(hint).toBeVisible();
    await expect(hint).toContainText("Chrome");
    await expect(hint).toContainText("Safari");
    await expect(hint).toContainText("keep using Uttar here");
    await expect(hint).not.toContainText("Download");

    await hint.getByRole("button", { name: "Got it" }).click();
    await expect(hint).toBeHidden();
    await page.getByRole("tab", { name: "Notes" }).click();
    await expect(page.getByRole("tab", { name: "Notes" })).toHaveAttribute("aria-selected", "true");
  });
});

test.describe("running as an installed app", () => {
  // Opened from the home screen or app list, the app runs standalone. Chromium
  // can't emulate that display mode, so these tests stand in what an
  // installed app reports: Android and computers through the display-mode
  // media query, iPhone and iPad through navigator.standalone.
  test("Get the App is hidden on Android or a computer", async ({ page }) => {
    await page.addInitScript(() => {
      const realMatchMedia = window.matchMedia.bind(window);
      window.matchMedia = (query) =>
        /display-mode:\s*standalone/.test(query) ? { ...realMatchMedia(query), matches: true, media: query } : realMatchMedia(query);
    });
    await page.goto(APP);

    await expect(page.getByRole("button", { name: "About" })).toBeVisible();
    await expect(getTheApp(page)).toBeHidden();
  });

  test("Get the App is hidden on an iPhone", async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, "standalone", { value: true }));
    await page.goto(APP);

    await expect(page.getByRole("button", { name: "About" })).toBeVisible();
    await expect(getTheApp(page)).toBeHidden();
  });

  test("Get the App hides once the Student installs Uttar from the prompt", async ({ page }) => {
    await page.goto(APP);
    await offerInstallPrompt(page);
    await getTheApp(page).click();
    await page.evaluate(() => window.dispatchEvent(new Event("appinstalled")));

    await expect(getTheApp(page)).toBeHidden();
  });
});

test.describe("on the Landing Page", () => {
  // The Landing Page offers Get the App in its top bar, hero and closing.
  test("Get the App opens the browser's install prompt where there is one", async ({ page }) => {
    await page.goto("/uttar/");
    await offerInstallPrompt(page);

    await getTheApp(page).first().click();

    expect(await installPromptsShown(page)).toBe(1);
  });

  test("once Uttar is installed, Get the App becomes Open app", async ({ page }) => {
    await page.goto("/uttar/");
    await page.evaluate(() => window.dispatchEvent(new Event("appinstalled")));

    await expect(getTheApp(page)).toHaveCount(0);
    await page.getByRole("link", { name: "Open app" }).first().click();
    await expect(page).toHaveURL(new RegExp(`${APP}$`));
  });
});
