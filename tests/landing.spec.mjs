import { test, expect } from "@playwright/test";
import { APP, readManifest } from "./helpers.mjs";

// The Landing Page at /uttar/ (#11): what a Student reads before opening the
// app, and the two ways in.

const LANDING = "/uttar/";
const PRIVACY_PROMISE =
  "Your answers and scores stay on your device. Only the request for a practice paper is sent when you ask for one.";

test.describe("on a 360px phone", () => {
  test.use({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true });

  test("nothing scrolls sideways and nothing is cut off at the right edge", async ({ page }) => {
    await page.goto(LANDING);
    await page.evaluate(() => document.fonts.ready);

    const sideways = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(sideways).toBe(0);

    // Clipping the page would hide overflow instead of fixing it, so every
    // visible element must also end inside the screen.
    const overflowing = await page.evaluate(() => {
      const width = document.documentElement.clientWidth;
      return [...document.body.querySelectorAll("*")]
        .filter((element) => {
          const box = element.getBoundingClientRect();
          return box.width > 0 && box.height > 0 && box.right > width + 0.5 && !element.closest("[aria-hidden=true]");
        })
        .map((element) => `${element.tagName.toLowerCase()} ${element.className}`.trim());
    });
    expect(overflowing).toEqual([]);
  });
});

test("Try it in your browser opens the app", async ({ page }) => {
  await page.goto(LANDING);
  await page.getByRole("link", { name: "Try it in your browser" }).click();
  await expect(page).toHaveURL(new RegExp(`${APP}$`));
  await expect(page.getByRole("heading", { name: "Choose a Subject" })).toBeVisible();
});

test("Get the App on the Landing Page installs the app that opens at /uttar/app/", async ({ page, request }) => {
  await page.goto(LANDING);
  await expect(page.getByRole("button", { name: "Get the App", exact: true })).toBeVisible();

  const { installed } = await readManifest(page, request);
  expect(installed.opens).toBe(APP);
  expect(installed.scope).toBe(APP);
});

test("the Landing Page asks nothing of other sites, and every file it asks for is there", async ({ page }) => {
  const requests = [];
  const failures = [];
  page.on("request", (request) => requests.push(request.url()));
  page.on("response", (response) => {
    if (response.status() >= 400) failures.push(`${response.status()} ${response.url()}`);
  });
  page.on("requestfailed", (request) => failures.push(`failed ${request.url()}`));

  await page.goto(LANDING);
  // Scroll to the end so lazy screenshots load too.
  for (let y = 0; y < (await page.evaluate(() => document.body.scrollHeight)); y += 600) {
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await page.waitForTimeout(50);
  }
  await page.waitForLoadState("networkidle");

  const origin = new URL(page.url()).origin;
  expect(requests.filter((url) => !url.startsWith("data:") && new URL(url).origin !== origin)).toEqual([]);
  expect(requests.some((url) => url.endsWith(".webp"))).toBe(true);
  expect(failures).toEqual([]);
});

test("the Landing Page shows the privacy promise, the FAQ and that Uttar is not affiliated with CBSE", async ({ page }) => {
  await page.goto(LANDING);

  await expect(page.getByRole("heading", { name: "Uttar", level: 1 })).toBeVisible();
  await expect(page.getByText(PRIVACY_PROMISE)).toBeVisible();
  await expect(page.getByText("Not affiliated with CBSE or NCERT").first()).toBeVisible();

  for (const question of ["Is Uttar free?", "Is Uttar an official CBSE app?", "Does it work offline?", "Who checks the Chapter Notes?"]) {
    await expect(page.getByRole("heading", { name: question })).toBeVisible();
  }

  for (const screen of ["Exam Screen", "Scorecard", "Chapter Notes"]) {
    await expect(page.getByRole("img", { name: new RegExp(screen) }).first()).toBeVisible();
  }

  await expect(page.getByRole("link", { name: /Prashna/ })).toHaveAttribute("href", "https://prashna.ambik99.workers.dev/");
  await expect(page.getByRole("contentinfo")).toContainText("Contact");
});
