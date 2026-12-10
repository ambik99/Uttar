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

test.describe("a circuit Diagram, on a phone in the dark theme", () => {
  test.use({ viewport: { width: 360, height: 740 }, colorScheme: "dark" });

  test("shows with its Question on the Exam Screen and again on the Scorecard", async ({ page }) => {
    const paper = aiPaper(1);
    paper.questions[0] = {
      ...paper.questions[0],
      question: "What is the current through the ammeter in the circuit shown?",
      options: ["1 A", "1.5 A", "2 A", "3 A"],
      correctIndex: 1,
      explanation: "R = 4 + 3 = 7 Ω ... ",
      diagram: {
        kind: "circuit",
        batteryVolts: 12,
        resistors: [
          { name: "R1", ohms: 4 },
          { name: "R2", ohms: 6 },
          { name: "R3", ohms: 6 },
        ],
        blocks: [{ branches: [["R1"]] }, { branches: [["R2"], ["R3"]] }],
        ammeter: true,
        voltmeterAcross: null,
        key: true,
      },
    };
    await standInWorker(page, { body: { ok: true, paper } });
    await chooseSubject(page, "Science");
    await page.getByLabel("Question Count").fill("1");
    await page.getByRole("button", { name: "Start AI Practice Paper (1 Question)" }).click();

    const name = /^Circuit diagram: a 12 V battery, a plug key and an ammeter in series with R₁ \(4 Ω\)/;
    const diagram = page.getByRole("img", { name });
    await expect(diagram).toBeVisible();
    await expect(diagram.getByText("R₂")).toBeVisible();
    const box = await diagram.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(360);
    // Drawn in the page's text colour, so it shows on the dark theme.
    const stroke = await diagram.locator("svg").evaluate((svg) => getComputedStyle(svg).stroke);
    const text = await page.locator("body").evaluate((body) => getComputedStyle(body).color);
    expect(stroke).toBe(text);

    await page.getByRole("radio", { name: /1\.5 A/ }).check();
    await submitAttempt(page);
    await expect(page.getByRole("heading", { name: "Scorecard" })).toBeVisible();
    await expect(page.getByRole("img", { name })).toBeVisible();
  });
});

test.describe("a ray diagram, on a phone in the dark theme", () => {
  test.use({ viewport: { width: 360, height: 740 }, colorScheme: "dark" });

  test("shows with its Question on the Exam Screen and again on the Scorecard", async ({ page }) => {
    const paper = aiPaper(1);
    paper.questions[0] = {
      ...paper.questions[0],
      chapter: "Ch 9: Light – Reflection and Refraction",
      topic: "Mirror formula",
      question: "An object 4 cm tall is 20 cm in front of the concave mirror in the figure, and its image 60 cm in front. What is the focal length?",
      options: ["15 cm", "20 cm", "30 cm", "40 cm"],
      correctIndex: 0,
      explanation: "1/f = 1/v + 1/u = -1/60 - 1/20 = -1/15, so f = -15 cm.",
      diagram: {
        kind: "ray",
        element: "concave-mirror",
        focalLength: null,
        objectDistance: -20,
        objectHeight: 4,
        imageDistance: -60,
        showImage: true,
      },
    };
    await standInWorker(page, { body: { ok: true, paper } });
    await chooseSubject(page, "Science");
    await page.getByLabel("Question Count").fill("1");
    await page.getByRole("button", { name: "Start AI Practice Paper (1 Question)" }).click();

    const name =
      "Ray diagram: a concave mirror of unknown focal length, with an object 4 cm tall 20 cm in front of it. The reflected rays meet in a real, inverted image 60 cm in front of the mirror.";
    const diagram = page.getByRole("img", { name });
    await expect(diagram).toBeVisible();
    await expect(diagram.getByText("Focal length: ?")).toBeVisible();
    await expect(diagram.getByText("60 cm")).toBeVisible();
    // The rays and the image fit a 360 px phone too.
    for (const part of ["image", "ray-in", "ray-out"]) {
      const partBox = await diagram.locator(`[data-part="${part}"]`).first().boundingBox();
      expect(partBox.x).toBeGreaterThanOrEqual(0);
      expect(partBox.x + partBox.width).toBeLessThanOrEqual(360);
    }
    const box = await diagram.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(360);
    // Drawn in the page's text colour, so it shows on the dark theme.
    const stroke = await diagram.locator("svg").evaluate((svg) => getComputedStyle(svg).stroke);
    const text = await page.locator("body").evaluate((body) => getComputedStyle(body).color);
    expect(stroke).toBe(text);

    await page.getByRole("radio", { name: /^15 cm/ }).check();
    await submitAttempt(page);
    await expect(page.getByRole("heading", { name: "Scorecard" })).toBeVisible();
    await expect(page.getByRole("img", { name })).toBeVisible();
  });
});

test.describe("a geometry Diagram, on a phone in the dark theme", () => {
  test.use({ viewport: { width: 360, height: 740 }, colorScheme: "dark" });

  test("shows with its Question on the Exam Screen and again on the Scorecard", async ({ page }) => {
    const paper = { ...aiPaper(1), subjectId: "10-math-std" };
    const part = (value, show) => ({ value, show });
    paper.questions[0] = {
      ...paper.questions[0],
      chapter: "Ch 6: Triangles",
      topic: "Basic Proportionality Theorem",
      question: "In the figure, DE ∥ BC. If AD = x, DB = x − 2, AE = x + 2 and EC = x − 1, find x.",
      options: ["2", "3", "4", "5"],
      correctIndex: 2,
      explanation: "AD/DB = AE/EC, so x(x − 1) = (x − 2)(x + 2), and x = 4.",
      diagram: {
        kind: "triangle",
        unit: "cm",
        vertices: ["A", "B", "C"],
        sides: [part(6, "none"), part(7.5, "none"), part(9, "none")],
        angles: [part(null, "none"), part(null, "none"), part(null, "none")],
        parallel: { d: "D", e: "E", ad: part(4, "x"), db: part(2, "x − 2"), ae: part(6, "x + 2"), ec: part(3, "x − 1"), de: part(null, "none") },
      },
    };
    await standInWorker(page, { body: { ok: true, paper } });
    await chooseSubject(page, "Mathematics (Standard)");
    await page.getByLabel("Question Count").fill("1");
    await page.getByRole("button", { name: "Start AI Practice Paper (1 Question)" }).click();

    const name = "Triangle ABC. DE is parallel to BC, with D on AB and E on AC: AD = x, DB = x − 2, AE = x + 2 and EC = x − 1.";
    const diagram = page.getByRole("img", { name });
    await expect(diagram).toBeVisible();
    for (const label of ["x − 2", "x + 2", "D", "E"]) await expect(diagram.getByText(label, { exact: true })).toBeVisible();
    // The parallel line, with its marks on it and on BC, fits a 360 px phone.
    await expect(diagram.locator('[data-part="parallel-mark"]')).toHaveCount(2);
    for (const part of ["triangle", "parallel"]) {
      const partBox = await diagram.locator(`[data-part="${part}"]`).boundingBox();
      expect(partBox.x).toBeGreaterThanOrEqual(0);
      expect(partBox.x + partBox.width).toBeLessThanOrEqual(360);
    }
    // Drawn in the page's text colour, so it shows on the dark theme.
    const stroke = await diagram.locator("svg").evaluate((svg) => getComputedStyle(svg).stroke);
    const text = await page.locator("body").evaluate((body) => getComputedStyle(body).color);
    expect(stroke).toBe(text);

    await page.getByRole("radio", { name: /^4/ }).check();
    await submitAttempt(page);
    await expect(page.getByRole("heading", { name: "Scorecard" })).toBeVisible();
    await expect(page.getByRole("img", { name })).toBeVisible();
  });
});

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
      diagramKinds: ["circuit", "ray", "triangle", "heights", "tangents"],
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
