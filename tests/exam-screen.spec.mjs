import { test, expect } from "@playwright/test";
import { APP, SCIENCE, nextQuestion, startSciencePaper, tab } from "./helpers.mjs";

// The Exam Screen (docs/feature-inventory.md: Exam Screen).

const palette = (page) => page.getByRole("complementary").getByRole("navigation", { name: "Question Palette" });
const timer = (page) => page.getByRole("banner").getByText(/^\d\d:\d\d$/);

test("shows one Question at a time with its Section, marks and source; the tabs give way to the Timer", async ({ page }) => {
  await startSciencePaper(page);
  await expect(page.getByText("Section A1 markMCQOffline Question Bank")).toBeVisible();
  await expect(page.getByRole("tablist")).toHaveCount(0);
  await expect(timer(page)).toBeVisible();
  await expect(page.getByRole("banner").getByText("of 3 hours")).toBeVisible();
});

test("an Assertion–Reason Question shows the Assertion and Reason separately", async ({ page }) => {
  await startSciencePaper(page);
  await nextQuestion(page);
  await expect(page.getByText("Assertion (A)", { exact: true })).toBeVisible();
  await expect(page.getByText("Reason (R)", { exact: true })).toBeVisible();
  await expect(page.getByText("A convex mirror is always preferred as a rear-view mirror in vehicles.")).toBeVisible();
});

test("a written Question has a text box with a live word count", async ({ page }) => {
  await startSciencePaper(page);
  await nextQuestion(page);
  await nextQuestion(page);
  const box = page.getByLabel("Write your Short Answer (50–80 words)");
  await box.fill("Blood is kept apart for energy");
  await expect(page.getByText("6 words")).toBeVisible();
});

test("a Case Question shows its case above the Question", async ({ page }) => {
  await startSciencePaper(page);
  await palette(page).getByRole("button", { name: /^Question 5,/ }).click();
  await expect(page.getByText("Case Study")).toBeVisible();
  await expect(page.getByText(/three resistors of resistances 2 Ω, 3 Ω, and 6 Ω/)).toBeVisible();
});

test("Previous, Clear Response and Save & Next move through the paper", async ({ page }) => {
  await startSciencePaper(page);
  await expect(page.getByRole("button", { name: "Previous" })).toBeDisabled();
  await page.getByRole("radio", { name: SCIENCE.mcqRight }).check();
  await page.getByRole("button", { name: "Clear Response" }).click();
  await expect(page.getByRole("radio", { checked: true })).toHaveCount(0);
  await nextQuestion(page);
  await expect(page.getByRole("heading", { name: "Question 2 of 5" })).toBeVisible();
  await page.getByRole("button", { name: "Previous" }).click();
  await expect(page.getByRole("heading", { name: "Question 1 of 5" })).toBeVisible();
});

test("the Question Palette is grouped by Section, shows answered and marked Questions, and jumps", async ({ page }) => {
  await startSciencePaper(page);
  await expect(palette(page).getByRole("heading")).toHaveText(["Section A", "Section C", "Section D", "Section E"]);
  await page.getByRole("radio", { name: SCIENCE.mcqRight }).check();
  await page.getByRole("button", { name: "Mark for Review" }).click();
  await expect(page.getByRole("button", { name: "Marked for Review", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(palette(page).getByText("1 of 5 answered")).toBeVisible();
  await expect(palette(page).getByRole("button", { name: "Question 1, answered, marked for review" })).toBeVisible();

  await palette(page).getByRole("button", { name: "Question 4, not answered" }).click();
  await expect(page.getByRole("heading", { name: "Question 4 of 5" })).toBeVisible();
  await expect(page.getByText("Section D5 marksLong Answer")).toBeVisible();
});

test("the last Question's button submits, after a confirmation that counts unanswered Questions", async ({ page }) => {
  await startSciencePaper(page);
  await page.getByRole("radio", { name: SCIENCE.mcqRight }).check();
  await palette(page).getByRole("button", { name: /^Question 5,/ }).click();
  await page.getByRole("main").getByRole("button", { name: "Submit" }).click();
  const confirm = page.getByRole("dialog", { name: "Submit your Attempt?" });
  await expect(confirm).toContainText("You have answered 1 of 5 Questions. 4 Questions are unanswered and will score 0.");
  await confirm.getByRole("button", { name: "Keep answering" }).click();
  await expect(page.getByRole("heading", { name: "Question 5 of 5" })).toBeVisible();
});

test("Exit offers Resume, and Discard asks again before losing the Attempt", async ({ page }) => {
  await startSciencePaper(page);
  await page.getByRole("button", { name: "Exit" }).click();
  await page.getByRole("dialog", { name: "Leave this Attempt?" }).getByRole("button", { name: "Resume" }).click();
  await expect(page.getByRole("heading", { name: "Question 1 of 5" })).toBeVisible();

  await page.getByRole("button", { name: "Exit" }).click();
  await page.getByRole("button", { name: "Discard Attempt" }).click();
  const confirm = page.getByRole("dialog", { name: "Discard this Attempt?" });
  await confirm.getByRole("button", { name: "Keep Attempt" }).click();
  await expect(page.getByRole("heading", { name: "Question 1 of 5" })).toBeVisible();

  await page.getByRole("button", { name: "Exit" }).click();
  await page.getByRole("button", { name: "Discard Attempt" }).click();
  await page.getByRole("dialog", { name: "Discard this Attempt?" }).getByRole("button", { name: "Discard Attempt" }).click();
  await expect(page.getByRole("status")).toHaveText("Attempt discarded.");
  await expect(tab(page, "Practice")).toHaveAttribute("aria-selected", "true");

  await page.reload();
  await expect(page.getByRole("heading", { name: "Choose a Subject" })).toBeVisible();
  await tab(page, "Results").click();
  await expect(page.getByText("No Results yet.")).toBeVisible();
});

test("reloading mid-exam keeps the answers, marks for review, current Question and elapsed time", async ({ page }) => {
  // A paused clock, so the Timer moves only with runFor, however slow the machine.
  await page.clock.install({ time: new Date("2026-12-01T10:00:00+05:30") });
  await page.clock.pauseAt(new Date("2026-12-01T10:00:01+05:30"));
  await startSciencePaper(page);
  await page.getByRole("radio", { name: SCIENCE.mcqRight }).check();
  await page.getByRole("button", { name: "Mark for Review" }).click();
  await nextQuestion(page);
  await nextQuestion(page);
  await page.getByLabel(/Write your Short Answer/).fill("Kept after a reload");
  await page.clock.runFor(65_000);
  await expect(timer(page)).toHaveText("01:05");

  await page.reload();
  await expect(page.getByRole("heading", { name: "Question 3 of 5" })).toBeVisible();
  await expect(page.getByLabel(/Write your Short Answer/)).toHaveValue("Kept after a reload");
  await expect(timer(page)).toHaveText("01:05");
  await expect(palette(page).getByRole("button", { name: "Question 1, answered, marked for review" })).toBeVisible();
  await page.clock.runFor(5_000);
  await expect(timer(page)).toHaveText("01:10");

  // The theme toggle still works after reopening on the Exam Screen.
  await page.getByRole("button", { name: "Dark theme" }).click();
  await expect(page.getByRole("button", { name: "Dark theme" })).toHaveAttribute("aria-pressed", "true");
});

test.describe("on a phone 360px wide", () => {
  test.use({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true });

  test("the Question Palette opens as a drawer from the top bar, and nothing scrolls sideways", async ({ page }) => {
    await startSciencePaper(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
    await page.getByRole("button", { name: "Palette" }).click();
    const drawer = page.getByRole("dialog", { name: "Question Palette" });
    await drawer.getByRole("button", { name: "Question 3, not answered" }).click();
    await expect(drawer).toBeHidden();
    await expect(page.getByRole("heading", { name: "Question 3 of 5" })).toBeVisible();
    await expect(page.getByRole("banner").getByRole("button", { name: "Submit" })).toBeInViewport();
  });
});

test("the app reopens on the Exam Screen at its address", async ({ page }) => {
  await startSciencePaper(page);
  await page.goto(APP);
  await expect(page.getByRole("heading", { name: "Question 1 of 5" })).toBeVisible();
});
