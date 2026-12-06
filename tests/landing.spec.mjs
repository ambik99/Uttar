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

    // The page clips sideways overflow, which would hide a mistake instead of
    // fixing it, so every visible element must also end inside the screen.
    // Only parts meant to be cropped (the tour's frame, the drifting Subjects)
    // may reach past it, inside a box of their own that clips them.
    const overflowing = await page.evaluate(() => {
      const width = document.documentElement.clientWidth;
      const croppedByItsBox = (element) => {
        for (let box = element.parentElement; box && box !== document.body; box = box.parentElement) {
          if (getComputedStyle(box).overflowX !== "visible") return true;
        }
        return false;
      };
      return [...document.body.querySelectorAll("*")]
        .filter((element) => {
          const box = element.getBoundingClientRect();
          return box.width > 0 && box.height > 0 && box.right > width + 0.5 && !croppedByItsBox(element);
        })
        .map((element) => `${element.tagName.toLowerCase()} ${element.className}`.trim());
    });
    expect(overflowing).toEqual([]);
  });
});

test("Try it in your browser opens the app", async ({ page }) => {
  await page.goto(LANDING);
  await page.getByRole("link", { name: "Try it in your browser" }).first().click();
  await expect(page).toHaveURL(new RegExp(`${APP}$`));
  await expect(page.getByRole("heading", { name: "Choose a Subject" })).toBeVisible();
});

test("Get the App on the Landing Page installs the app that opens at /uttar/app/", async ({ page, request }) => {
  await page.goto(LANDING);
  await expect(page.getByRole("button", { name: "Get the App", exact: true }).first()).toBeVisible();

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

  await expect(page.getByRole("heading", { name: "Practise your board exam", level: 1 })).toBeVisible();
  await expect(page.getByText(PRIVACY_PROMISE)).toBeVisible();
  await expect(page.getByText("Not affiliated with CBSE or NCERT").first()).toBeVisible();

  for (const question of ["Is Uttar free?", "Is Uttar an official CBSE app?", "Does it work offline?", "Who checks the Chapter Notes?"]) {
    await expect(page.getByRole("heading", { name: question })).toBeVisible();
  }

  // Screenshots of each, some waiting in the tour until their step.
  for (const screen of ["Exam Screen", "Scorecard", "Chapter Notes"]) {
    await expect(page.getByAltText(new RegExp(screen)).first()).toBeAttached();
  }

  await expect(page.getByRole("link", { name: "Prashna for teachers" })).toHaveAttribute("href", "https://prashna.ambik99.workers.dev/");
  await expect(page.getByRole("contentinfo")).toContainText("Contact");
});
