import { test, expect } from "@playwright/test";
import { APP, SCIENCE, answerAndSubmitScience, nextQuestion, startSciencePaper, submitAttempt, tab } from "./helpers.mjs";

// The Scorecard, Self-Marking, Topic Links, Results and Friend Codes
// (docs/feature-inventory.md). Known-good values for Science's paper: MCQ
// right (1), A–R wrong, both written answers unmarked, Case skipped: 1 of 14.

// The value of a Scorecard statistic: the definition in the group whose term is `name`.
const stat = (page, name) =>
  page
    .locator(".stats > div")
    .filter({ has: page.getByRole("term").filter({ hasText: new RegExp(`^${name}$`) }) })
    .getByRole("definition");
const question = (page, n) => page.getByRole("article", { name: `Question ${n}` });

test("the Scorecard marks objective Questions automatically, with explanations", async ({ page }) => {
  await answerAndSubmitScience(page);
  await expect(page.getByText(/Class 10 • Science \(086\) • Submitted/)).toBeVisible();
  await expect(stat(page, "Score")).toHaveText("1 / 14");
  await expect(stat(page, "Accuracy")).toHaveText("33%");
  await expect(tab(page, "Results")).toHaveAttribute("aria-selected", "true");

  await expect(question(page, 1)).toContainText("Correct (1 mark)");
  await expect(question(page, 1)).toContainText(/Ferric oxide \(Fe₂O₃\) — correct answer \(your answer\)/);
  await expect(question(page, 2)).toContainText("Incorrect (0 marks)");
  await expect(question(page, 2)).toContainText("Convex mirrors diverge light rays");
  await expect(question(page, 5)).toContainText("Skipped (0 marks)");
  await expect(question(page, 5)).toContainText(/1 Ω and 6 A — correct answer/);
});

test("Self-Marking adds to the score and the Friend Code, and stays within the Question's marks", async ({ page }) => {
  await answerAndSubmitScience(page);
  const short = question(page, 3);
  await expect(short).toContainText("Mammals need energy so blood is kept apart.");
  await expect(short).toContainText("Model Answer");
  await expect(short).toContainText("High energy demand for thermoregulation (1M)");
  const marks = short.getByRole("group", { name: /Your marks for Question 3/ });
  await expect(marks.getByRole("radio")).toHaveCount(4);
  for (const n of ["0", "1", "2", "3"]) await expect(marks.getByRole("radio", { name: n, exact: true })).toBeVisible();

  await marks.getByRole("radio", { name: "3" }).check();
  await expect(stat(page, "Score")).toHaveText("4 / 14");
  await expect(page.getByText("UTTAR-10-086-4OF14-STUDENT")).toBeVisible();

  await question(page, 4).getByRole("radio", { name: "5" }).check();
  await expect(stat(page, "Score")).toHaveText("9 / 14");

  // Marks survive a reload.
  await page.reload();
  await tab(page, "Results").click();
  await page.getByRole("button", { name: "Open Scorecard" }).click();
  await expect(stat(page, "Score")).toHaveText("9 / 14");
});

test("each Question has Topic Links to NCERT, DIKSHA and Khan Academy searches", async ({ page }) => {
  await answerAndSubmitScience(page);
  const links = question(page, 1).getByRole("link");
  await expect(links).toHaveText(["Search NCERT", "Search DIKSHA", "Search Khan Academy"]);
  await expect(links.first()).toHaveAttribute("href", /google\.com\/search\?q=site%3Ancert\.nic\.in/);
  await expect(links.nth(2)).toHaveAttribute("href", /khanacademy\.org\/search/);
});

test("Needs review shows only objective Questions answered wrongly or skipped", async ({ page }) => {
  await answerAndSubmitScience(page);
  await page.getByRole("radio", { name: "Needs review" }).check();
  await expect(page.getByRole("article")).toHaveCount(2);
  await expect(question(page, 2)).toBeVisible();
  await expect(question(page, 5)).toBeVisible();
});

test("Accuracy shows — when a paper has no objective Questions", async ({ page }) => {
  await page.goto(APP);
  await page.getByRole("button", { name: "Science", exact: true }).click();
  for (const name of [/^MCQ/, /^Assertion–Reason/, /^Competency\/Case/]) await page.getByRole("checkbox", { name }).uncheck();
  await page.getByRole("button", { name: "Start Offline Practice Paper (2 Questions)" }).click();
  await submitAttempt(page);
  await expect(stat(page, "Accuracy")).toHaveText("—");
});

test.describe("Results", () => {
  test("start empty, with a way to start a Practice Paper", async ({ page }) => {
    await page.goto(APP);
    await tab(page, "Results").click();
    await expect(page.getByText("No Results yet.")).toBeVisible();
    await page.getByRole("button", { name: "Start a Practice Paper" }).click();
    await expect(page.getByRole("heading", { name: "Choose a Subject" })).toBeVisible();
  });

  test("list every submitted Attempt, newest first, and survive a reload", async ({ page }) => {
    await answerAndSubmitScience(page);
    await startSciencePaper(page);
    await page.getByRole("radio", { name: SCIENCE.mcqRight }).check();
    await nextQuestion(page);
    await page.getByRole("radio", { name: SCIENCE.arRight }).check();
    await submitAttempt(page);
    await page.reload();
    await tab(page, "Results").click();
    const rows = page.getByRole("listitem").filter({ hasText: "Class 10 • Science (086)" });
    await expect(rows).toHaveCount(2);
    await expect(rows.first()).toContainText("Score 2 / 14 • Accuracy 67%");
    await expect(rows.nth(1)).toContainText("Score 1 / 14 • Accuracy 33%");
  });

  test("a Result is deleted only after a confirmation", async ({ page }) => {
    await answerAndSubmitScience(page);
    await page.getByRole("button", { name: "← All Results" }).click();
    await page.getByRole("button", { name: "Delete" }).click();
    await page.getByRole("dialog", { name: "Delete this Result?" }).getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByRole("button", { name: "Open Scorecard" })).toBeVisible();
    await page.getByRole("button", { name: "Delete" }).click();
    await page.getByRole("dialog", { name: "Delete this Result?" }).getByRole("button", { name: "Delete Result" }).click();
    await expect(page.getByText("No Results yet.")).toBeVisible();
  });
});

test.describe("Friend Codes", () => {
  test.use({ permissions: ["clipboard-read", "clipboard-write"] });

  test("Share asks for the Student Name the first time, then copies the Scorecard with the Friend Code", async ({ page }) => {
    await answerAndSubmitScience(page);
    await page.getByRole("button", { name: "Share Friend Code" }).click();
    const ask = page.getByRole("dialog", { name: "Your name for Friend Codes" });
    await ask.getByLabel("Your name").fill("Riya Sen");
    await ask.getByRole("button", { name: "Copy Friend Code" }).click();
    await expect(page.getByRole("status")).toHaveText("Friend Code copied. Paste it to your friends.");
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toContain("Class 10 • Science (086)");
    expect(copied).toContain("Score 1/14 • Accuracy 33%");
    expect(copied).toContain("Friend Code: UTTAR-10-086-1OF14-RIYASE");

    // Not asked again.
    await page.getByRole("button", { name: "Share Friend Code" }).click();
    await expect(ask).toBeHidden();
    await expect(page.getByRole("status")).toHaveText("Friend Code copied. Paste it to your friends.");
  });

  test("a friend's code shows their score beside the Student's latest Result, and can be removed", async ({ page }) => {
    await answerAndSubmitScience(page);
    await page.getByRole("button", { name: "← All Results" }).click();
    await page.getByLabel("Your name for Friend Codes").fill("Aarav");
    await page.getByLabel("Friend Code", { exact: true }).fill("My Uttar Scorecard\nFriend Code: UTTAR-12-041-60OF80-MEERA");
    await page.getByRole("button", { name: "Add Friend Score" }).click();
    await expect(page.getByRole("status")).toHaveText("Added MEERA's score (60 / 80).");

    const scores = page.getByRole("list", { name: "Scores" }).getByRole("listitem");
    await expect(scores.first()).toContainText("You (AARAV)1 / 14 (7%)");
    await expect(scores.nth(1)).toContainText("MEERA60 / 80 (75%)");
    await expect(scores.nth(1)).toContainText("Class 12 • Mathematics");

    await page.reload();
    await tab(page, "Results").click();
    await page.getByRole("button", { name: "Remove MEERA" }).click();
    await page.getByRole("dialog", { name: "Remove this friend?" }).getByRole("button", { name: "Remove" }).click();
    await expect(page.getByRole("list", { name: "Scores" }).getByRole("listitem")).toHaveCount(1);
  });

  test("a malformed code shows a message instead of failing", async ({ page }) => {
    await page.goto(APP);
    await tab(page, "Results").click();
    await page.getByLabel("Friend Code", { exact: true }).fill("UTTAR-10-086-oops");
    await page.getByRole("button", { name: "Add Friend Score" }).click();
    await expect(page.getByText("That isn't a Friend Code. A Friend Code looks like UTTAR-10-086-12OF14-ANANYA.")).toBeVisible();
    await page.getByLabel("Friend Code", { exact: true }).fill("UTTAR-10-086-20OF14-ANANYA");
    await page.getByRole("button", { name: "Add Friend Score" }).click();
    await expect(page.getByText("The score in that Friend Code (20 of 14) can't be right.")).toBeVisible();
    await expect(page.getByRole("list", { name: "Scores" })).toHaveCount(0);
  });

  test("there is no made-up demo friend", async ({ page }) => {
    await page.goto(APP);
    await tab(page, "Results").click();
    await expect(page.getByText("Ananya Verma")).toHaveCount(0);
    await expect(page.getByRole("list", { name: "Scores" })).toHaveCount(0);
  });
});
