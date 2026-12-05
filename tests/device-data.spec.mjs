import { test, expect } from "@playwright/test";
import { APP, answerAndSubmitScience, tab } from "./helpers.mjs";

// What Uttar keeps on the device is read through versioned schemas: corrupt
// or unknown data is ignored and never breaks the app.

test("corrupt saved data doesn't break the app, and good Results are kept", async ({ page, context }) => {
  // A real Result, made the way a Student makes one.
  await answerAndSubmitScience(page);
  const goodResults = await page.evaluate(() => JSON.parse(localStorage.getItem("uttar.results")));
  expect(goodResults).toHaveLength(1);

  const fresh = await context.newPage();
  const errors = [];
  fresh.on("pageerror", (error) => errors.push(error.message));
  await fresh.addInitScript((results) => {
    if (sessionStorage.getItem("planted")) return;
    sessionStorage.setItem("planted", "yes");
    localStorage.setItem("uttar.attempt", "{this is not json");
    localStorage.setItem("uttar.results", JSON.stringify([...results, { version: 1, id: "broken" }, "nonsense"]));
    localStorage.setItem("uttar.friends", JSON.stringify({ version: 99 }));
    localStorage.setItem("uttar.studentName", JSON.stringify(42));
  }, goodResults);
  await fresh.goto(APP);

  await expect(fresh.getByRole("heading", { name: "Choose a Subject" })).toBeVisible();
  await tab(fresh, "Results").click();
  await expect(fresh.getByRole("button", { name: "Open Scorecard" })).toHaveCount(1);
  await expect(fresh.getByLabel("Your name for Friend Codes")).toHaveValue("");
  expect(errors).toEqual([]);
});

test("an Attempt saved by an unknown version is ignored", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("uttar.attempt", JSON.stringify({ version: 7, id: "attempt-1", paper: {} }));
  });
  await page.goto(APP);
  await expect(page.getByRole("heading", { name: "Choose a Subject" })).toBeVisible();
});

test("today's app's saved keys are not read", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("uttar_saved_papers", JSON.stringify([{ id: "old" }]));
    localStorage.setItem("uttar_student_name", "Aarav Sharma");
  });
  await page.goto(APP);
  await tab(page, "Results").click();
  await expect(page.getByText("No Results yet.")).toBeVisible();
  await expect(page.getByLabel("Your name for Friend Codes")).toHaveValue("");
});
