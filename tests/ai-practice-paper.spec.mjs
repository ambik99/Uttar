import { test, expect } from "@playwright/test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chooseSubject, submitAttempt } from "./helpers.mjs";

// AI Practice Papers (docs/adr/0002, issue #9), with the Worker and the
// Turnstile script replaced by stand-ins.

// The Turnstile script, replaced by one that passes at once.
const TURNSTILE_STAND_IN = `
  window.turnstile = {
    render(container, options) { window.__turnstile = options; return "widget-1"; },
    reset() {},
    execute() { setTimeout(() => window.__turnstile.callback("token-from-turnstile"), 0); },
    remove() {},
  };
`;

/** A Class 10 Science AI Practice Paper of `count` MCQs. */
function aiPaper(count) {
  return {
    version: 1,
    subjectId: "10-science",
    source: "ai",
    questions: Array.from({ length: count }, (_, i) => ({
      id: `ai-${i + 1}`,
      format: "mcq",
      marks: 1,
      section: "Section A",
      chapter: "Ch 11: Electricity",
      topic: "Ohm's Law",
      question: `AI Question ${i + 1}: what is the SI unit of resistance?`,
      options: ["ohm", "volt", "ampere", "watt"],
      correctIndex: 0,
      explanation: "R = V / I, measured in ohms.",
    })),
  };
}

const ERRORS = {
  "rate-limit": 429,
  "daily-limit": 429,
  "bot-check": 403,
  failed: 502,
};

/** Answers /uttar/api/paper with `reply` ({ status, body }, or a function giving one), and records what the app sent. */
async function standInWorker(page, reply) {
  const sent = [];
  await page.route("https://challenges.cloudflare.com/**", (route) =>
    route.fulfill({ contentType: "text/javascript", body: TURNSTILE_STAND_IN }),
  );
  await page.route("**/uttar/api/paper", async (route) => {
    sent.push(route.request().postDataJSON());
    const next = typeof reply === "function" ? await reply() : reply;
    await route.fulfill({ status: next.status ?? 200, contentType: "application/json", body: JSON.stringify(next.body) });
  });
  return sent;
}

const startAi = (page, count) => page.getByRole("button", { name: `Start AI Practice Paper (${count} Questions)` });

test("a Student gets a 20-Question Class 10 Science AI Practice Paper, takes it and sees the Scorecard", async ({ page }) => {
  const sent = await standInWorker(page, { body: { ok: true, paper: aiPaper(20) } });
  await chooseSubject(page, "Science");
  await page.getByLabel("Question Count").fill("20");
  await page.getByText("Chapter Focus").click();
  await page.getByRole("checkbox", { name: "Ch 11: Electricity" }).check();
  await startAi(page, 20).click();

  await expect(page.getByRole("heading", { name: "Question 1 of 20" })).toBeVisible();
  await expect(page.getByText("AI Question 1: what is the SI unit of resistance?")).toBeVisible();
  expect(sent).toEqual([
    {
      schoolClass: "10",
      subjectId: "10-science",
      count: 20,
      formats: ["mcq", "ar", "competency", "short", "long"],
      chapters: ["Ch 11: Electricity"],
      passageMode: "both",
      turnstileToken: "token-from-turnstile",
    },
  ]);

  await page.getByRole("radio", { name: /ohm/ }).check();
  await submitAttempt(page);
  await expect(page.getByRole("heading", { name: "Scorecard" })).toBeVisible();
});

test("shows that the paper is being written, and keeps the buttons from being pressed twice", async ({ page }) => {
  let release;
  const held = new Promise((resolve) => (release = resolve));
  await standInWorker(page, async () => {
    await held;
    return { body: { ok: true, paper: aiPaper(5) } };
  });
  await chooseSubject(page, "Science");
  await startAi(page, 5).click();
  await expect(page.getByRole("status").filter({ hasText: "Writing your AI Practice Paper" })).toBeVisible();
  await expect(startAi(page, 5)).toBeDisabled();
  await expect(page.getByRole("button", { name: "Start Offline Practice Paper (5 Questions)" })).toBeDisabled();
  release();
  await expect(page.getByRole("heading", { name: "Question 1 of 5" })).toBeVisible();
});

test.describe("when there is no AI Practice Paper", () => {
  const cases = [
    ["rate-limit", "You can have 5 AI Practice Papers an hour. Please try again later."],
    ["daily-limit", "Uttar has written all the AI Practice Papers it can today. Please try again tomorrow."],
    ["bot-check", "The bot check did not pass. Please try again."],
    ["failed", "The AI Practice Paper could not be written. Please try again."],
  ];
  for (const [error, message] of cases) {
    test(`says why (${error}) and offers the Offline Question Bank`, async ({ page }) => {
      await standInWorker(page, { status: ERRORS[error], body: { ok: false, error, message: "from the Worker" } });
      await chooseSubject(page, "Science");
      await startAi(page, 5).click();
      const alert = page.getByRole("alert");
      await expect(alert).toContainText(message);
      await expect(alert).toContainText("You can practise from the Offline Question Bank meanwhile.");
      await page.getByRole("button", { name: "Start Offline Practice Paper (5 Questions)" }).click();
      await expect(page.getByRole("heading", { name: "Question 1 of 5" })).toBeVisible();
    });
  }

  test("says the Student is offline, without asking the Worker", async ({ page, context }) => {
    const sent = await standInWorker(page, { body: { ok: true, paper: aiPaper(5) } });
    await chooseSubject(page, "Science");
    await context.setOffline(true);
    await startAi(page, 5).click();
    await expect(page.getByRole("alert")).toContainText("You're offline. AI Practice Papers need the internet.");
    await expect(page.getByRole("button", { name: "Start Offline Practice Paper (5 Questions)" })).toBeEnabled();
    expect(sent).toEqual([]);
  });

  test("says when the bot check can't load", async ({ page }) => {
    const sent = [];
    await page.route("https://challenges.cloudflare.com/**", (route) => route.abort("failed"));
    await page.route("**/uttar/api/paper", (route) => {
      sent.push(route.request());
      return route.abort();
    });
    await chooseSubject(page, "Science");
    await startAi(page, 5).click();
    await expect(page.getByRole("alert")).toContainText("The bot check could not load.");
    expect(sent).toEqual([]);
  });

  test("a Subject without bank Questions says why, with no Offline Question Bank to offer", async ({ page }) => {
    await standInWorker(page, { status: 429, body: { ok: false, error: "rate-limit", message: "" } });
    await chooseSubject(page, "Chemistry", "12");
    await startAi(page, 5).click();
    await expect(page.getByRole("alert")).toHaveText("You can have 5 AI Practice Papers an hour. Please try again later.");
    await expect(page.getByRole("button", { name: /Start Offline Practice Paper/ })).toHaveCount(0);
  });
});

test("the built site holds no Gemini key and never calls Gemini itself", () => {
  const files = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.(js|html|json|css|mjs)$/.test(name)) files.push(path);
    }
  };
  walk(fileURLToPath(new URL("../dist/uttar", import.meta.url)));
  expect(files.length).toBeGreaterThan(0);
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    for (const secret of ["GEMINI_API_KEY", "generativelanguage", "x-goog-api-key", "TURNSTILE_SECRET_KEY"]) {
      expect(text.includes(secret), `${secret} in ${file}`).toBe(false);
    }
    // The shape of a Google API key.
    expect(/AIza[0-9A-Za-z_-]{35}/.test(text), `a Google API key in ${file}`).toBe(false);
  }
});
