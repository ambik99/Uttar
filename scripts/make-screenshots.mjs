// Takes the Landing Page's screenshots from the real app, so they always show
// what Students will get: the Practice tab, the Exam Screen, the Scorecard and
// Chapter Notes, on a phone and on a computer. Copied from Prashna's. Run after changing how the
// app looks:
//
//   npm run build
//   node scripts/make-screenshots.mjs
//
// Needs the Playwright browser (npm run test:install-browsers) and ffmpeg on
// the PATH (to write WebP). Writes apps/landing/public/images/*.webp.

import { chromium } from "@playwright/test";
import { spawn, execFileSync } from "node:child_process";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { APP, SCIENCE, answerAndSubmitScience, nextQuestion, startSciencePaper } from "../tests/helpers.mjs";

const PORT = 4179;
const BASE = `http://localhost:${PORT}`;
const OUT = fileURLToPath(new URL("../apps/landing/public/images/", import.meta.url));

// Writes a PNG screenshot as WebP at the given widths: name-<width>.webp.
function toWebp(png, name, widths) {
  for (const width of widths) {
    execFileSync("ffmpeg", [
      "-y", "-loglevel", "error", "-i", png,
      "-vf", `scale=${width}:-1:flags=lanczos`,
      "-c:v", "libwebp", "-quality", "82", "-compression_level", "6",
      join(OUT, `${name}-${width}.webp`),
    ]);
  }
}

// The Practice tab: choosing a Class and Subject.
async function practiceSetup(page) {
  await page.goto(APP);
  await page.getByRole("heading", { name: "Choose a Subject" }).waitFor();
}

// The Exam Screen mid-Attempt: the MCQ answered, on the Assertion–Reason Question.
async function examScreen(page) {
  await startSciencePaper(page);
  await page.getByRole("radio", { name: SCIENCE.mcqRight }).check();
  await nextQuestion(page);
}

// The Scorecard after an Attempt with right, wrong and written answers.
async function scorecard(page) {
  await answerAndSubmitScience(page);
}

// Class 10 Science, Chapter 11: Electricity, with its Diagram.
async function chapterNotes(page) {
  await page.goto(APP);
  const notes = page.getByRole("tabpanel", { name: "Notes" });
  await page.getByRole("tab", { name: "Notes" }).click();
  await notes.getByRole("button", { name: "Science", exact: true }).click();
  await notes.getByRole("list", { name: /Chapters$/ }).getByRole("button", { name: "Ch 11: Electricity" }).click();
  await notes.getByRole("heading", { level: 3 }).first().waitFor();
}

const SCREENS = [
  ["practice", practiceSetup],
  ["exam", examScreen],
  ["scorecard", scorecard],
  ["notes", chapterNotes],
];

const DEVICES = {
  phone: {
    context: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
    widths: [390, 780],
  },
  desktop: {
    context: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.5 },
    widths: [960, 1920],
  },
};

const server = spawn(process.execPath, [fileURLToPath(new URL("./serve.mjs", import.meta.url)), String(PORT)], { stdio: "ignore" });
const work = await mkdtemp(join(tmpdir(), "uttar-shots-"));
const browser = await chromium.launch();

try {
  await new Promise((done) => setTimeout(done, 500));
  await mkdir(OUT, { recursive: true });

  for (const [device, { context, widths }] of Object.entries(DEVICES)) {
    for (const [screen, show] of SCREENS) {
      const page = await (
        await browser.newContext({ ...context, baseURL: BASE, colorScheme: "light", serviceWorkers: "block" })
      ).newPage();
      await show(page);
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => window.scrollTo(0, 0));
      const png = join(work, `${device}-${screen}.png`);
      await page.screenshot({ path: png });
      toWebp(png, `${device}-${screen}`, widths);
      await page.context().close();
    }
  }
} finally {
  await browser.close();
  server.kill();
  await rm(work, { recursive: true, force: true });
}

console.log(`Wrote the Landing Page's screenshots to ${OUT}`);
