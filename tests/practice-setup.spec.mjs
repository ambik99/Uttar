import { test, expect } from "@playwright/test";
import { APP, chooseSubject, tab } from "./helpers.mjs";

// Subjects and the Practice Setup (docs/feature-inventory.md: Subjects,
// Practice Setup, Offline Question Bank).

const subjectList = (page) => page.getByRole("list", { name: /Class \d+ Subjects/ });

test.describe("Subjects", () => {
  test("Class 10 has 11 Subjects and Class 12 has 18", async ({ page }) => {
    await page.goto(APP);
    await expect(subjectList(page).getByRole("listitem")).toHaveCount(11);
    await page.getByRole("radio", { name: "Class 12" }).check();
    await expect(subjectList(page).getByRole("listitem")).toHaveCount(18);
  });

  test("each Subject shows its CBSE code, Questions, marks, duration and Section Pattern", async ({ page }) => {
    await page.goto(APP);
    const science = subjectList(page).getByRole("listitem").filter({ has: page.getByRole("button", { name: "Science", exact: true }) });
    await expect(science).toContainText("Code 086 • 39 Questions • 80 marks • 3 hours");
    await expect(science).toContainText("Sec A: 20 MCQs/A-R (1M)");
  });

  test("Class 12 can be filtered by Stream; Class 10 has no Stream filter", async ({ page }) => {
    await page.goto(APP);
    await expect(page.getByRole("radio", { name: "Commerce" })).toHaveCount(0);
    await page.getByRole("radio", { name: "Class 12" }).check();
    await page.getByRole("radio", { name: "Commerce" }).check();
    await expect(subjectList(page).getByRole("button")).toHaveText([
      "Informatics Practices", "Accountancy", "Business Studies", "Economics",
    ]);
    // Switching Class resets the Stream filter.
    await page.getByRole("radio", { name: "Class 10" }).check();
    await page.getByRole("radio", { name: "Class 12" }).check();
    await expect(page.getByRole("radio", { name: "All" })).toBeChecked();
  });

  test("searching finds Subjects by name or code", async ({ page }) => {
    await page.goto(APP);
    await page.getByLabel("Search Subjects").fill("math");
    await expect(subjectList(page).getByRole("button")).toHaveText(["Mathematics (Standard)", "Mathematics (Basic)"]);
    await page.getByLabel("Search Subjects").fill("402");
    await expect(subjectList(page).getByRole("button")).toHaveText(["Information Technology"]);
    await page.getByLabel("Search Subjects").fill("astronomy");
    await expect(page.getByText("No Class 10 Subject matches “astronomy”.")).toBeVisible();
  });

  test("a Language Subject's Section Pattern is in its own script", async ({ page }) => {
    await page.goto(APP);
    await expect(page.getByText(/খ বিভাগ: ব্যাকরণ/)).toBeVisible();
  });
});

test.describe("the Practice Setup", () => {
  test("shows the Subject's details, and Back returns to the Subjects", async ({ page }) => {
    await chooseSubject(page, "Physics", "12");
    await expect(page.getByRole("heading", { name: "Physics" })).toBeVisible();
    await expect(page.getByText("Up to 33 Questions, 70 marks, 3 hours")).toBeVisible();
    await expect(page.getByText("042", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "← All Subjects" }).click();
    await expect(subjectList(page)).toBeVisible();
  });

  test("starts with all five Question Formats; the last one can't be unticked, and says why", async ({ page }) => {
    await chooseSubject(page, "Science");
    const formats = page.getByRole("group", { name: "Question Formats" });
    await expect(formats.getByRole("checkbox", { checked: true })).toHaveCount(5);
    for (const name of [/^Assertion–Reason/, /^Competency\/Case/, /^Short Answer/, /^Long Answer/]) {
      await formats.getByRole("checkbox", { name }).uncheck();
    }
    await formats.getByRole("checkbox", { name: /^MCQ/ }).click();
    await expect(formats.getByRole("checkbox", { name: /^MCQ/ })).toBeChecked();
    await expect(page.getByText("Keep at least one Question Format.")).toBeVisible();

    await page.getByRole("button", { name: "Choose the full CBSE mix" }).click();
    await expect(formats.getByRole("checkbox", { checked: true })).toHaveCount(5);
  });

  test("the Question Count starts at 5 and is capped at the Subject's maximum", async ({ page }) => {
    await chooseSubject(page, "Information Technology");
    const count = page.getByRole("slider", { name: /Question Count/ });
    await expect(count).toHaveValue("5");
    await expect(count).toHaveAttribute("max", "21");
    await page.getByRole("button", { name: "Half (10)" }).click();
    await expect(count).toHaveValue("10");
    await page.getByRole("button", { name: "Full Board (21)" }).click();
    await expect(count).toHaveValue("21");
  });

  test("tells the Student when the bank has fewer Questions than asked for", async ({ page }) => {
    await chooseSubject(page, "Science");
    await page.getByRole("button", { name: "Full Board (39)" }).click();
    await expect(
      page.getByText("The Offline Question Bank has only 5 Questions that match these choices, so the Practice Paper will have 5."),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Start Offline Practice Paper (5 Questions)" })).toBeEnabled();
  });

  test("Chapter Focus keeps the paper to the chosen Chapters", async ({ page }) => {
    await chooseSubject(page, "Science");
    await page.getByText("Chapter Focus").click();
    await page.getByRole("checkbox", { name: "Ch 11: Electricity" }).check();
    await expect(page.getByText("1 Chapter", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Start Offline Practice Paper (1 Question)" }).click();
    await expect(page.getByRole("heading", { name: "Question 1 of 1" })).toBeVisible();
    await expect(page.getByText("What is the equivalent resistance")).toBeVisible();
  });

  test("says so when no bank Question matches the choices", async ({ page }) => {
    await chooseSubject(page, "Science");
    await page.getByText("Chapter Focus").click();
    await page.getByRole("checkbox", { name: "Ch 8: Heredity" }).check();
    await expect(page.getByText(/No Questions in the Offline Question Bank match these choices/)).toBeVisible();
    await expect(page.getByRole("button", { name: /Start Offline Practice Paper/ })).toHaveCount(0);
  });

  test("a Subject with no bank Questions needs an internet connection", async ({ page }) => {
    await chooseSubject(page, "Chemistry", "12");
    await expect(page.getByText("Practice papers for this subject need an internet connection.")).toBeVisible();
    await expect(page.getByRole("button", { name: /Start Offline Practice Paper/ })).toHaveCount(0);
  });

  test("a Language Subject offers Passage Mode, Seen and Unseen to start", async ({ page }) => {
    await chooseSubject(page, "Hindi Course A");
    const mode = page.getByRole("group", { name: "Passage Mode" });
    await expect(mode.getByRole("radio")).toHaveCount(3);
    await expect(mode.getByRole("radio", { name: "Seen and Unseen" })).toBeChecked();
    await expect(page.getByText("Practice papers for this subject need an internet connection.")).toBeVisible();
  });

  test("a non-language Subject has no Passage Mode", async ({ page }) => {
    await chooseSubject(page, "Science");
    await expect(page.getByRole("group", { name: "Passage Mode" })).toHaveCount(0);
  });
});

test("there is no API key, provider or model setting anywhere", async ({ page }) => {
  await page.goto(APP);
  await page.getByRole("button", { name: "Science", exact: true }).click();
  for (const tabName of ["Practice", "Notes", "Results"]) {
    await tab(page, tabName).click();
    await expect(page.getByText(/API key|Test key|AI provider|Gemini|OpenAI/i)).toHaveCount(0);
    await expect(page.getByLabel(/key|provider|model/i)).toHaveCount(0);
  }
  await page.getByRole("button", { name: "About", exact: true }).click();
  await expect(page.getByRole("dialog").getByText(/API key|Test key/i)).toHaveCount(0);
});
