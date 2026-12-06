import { expect } from "@playwright/test";

export const APP = "/uttar/app/";

// Class 10 Science's Offline Question Bank paper, in Section order:
// Q1 MCQ (Section A, correct B), Q2 Assertion–Reason (Section A, correct A),
// Q3 Short Answer (Section C, 3 marks), Q4 Long Answer (Section D, 5 marks),
// Q5 Competency/Case (Section E, 4 marks, correct A). 14 marks in all.
export const SCIENCE = {
  mcqRight: /Ferric oxide/,
  mcqWrong: /Ferrous oxide/,
  arRight: /R is the correct explanation of A\.$/,
  caseRight: /1 Ω and 6 A/,
};

export const tab = (page, name) => page.getByRole("tab", { name });

export async function chooseSubject(page, name, schoolClass = "10") {
  await page.goto(APP);
  if (schoolClass === "12") await page.getByRole("radio", { name: "Class 12" }).check();
  await page.getByRole("button", { name, exact: true }).click();
}

/** Starts Class 10 Science's paper with every Question Format (5 Questions). */
export async function startSciencePaper(page) {
  await chooseSubject(page, "Science");
  await page.getByRole("button", { name: "Start Offline Practice Paper (5 Questions)" }).click();
  await expect(page.getByRole("heading", { name: "Question 1 of 5" })).toBeVisible();
}

export const nextQuestion = (page) => page.getByRole("button", { name: "Save & Next" }).click();

/** Submits from the top bar and confirms. */
export async function submitAttempt(page) {
  await page.getByRole("banner").getByRole("button", { name: "Submit" }).click();
  await page.getByRole("dialog", { name: "Submit your Attempt?" }).getByRole("button", { name: "Submit" }).click();
  await expect(page.getByRole("heading", { name: "Scorecard" })).toBeVisible();
}

/** Answers Science's paper: MCQ right, A–R wrong, both written answers, Case skipped. Then submits. */
export async function answerAndSubmitScience(page) {
  await startSciencePaper(page);
  await page.getByRole("radio", { name: SCIENCE.mcqRight }).check();
  await nextQuestion(page);
  await page.getByRole("radio", { name: /Assertion \(A\) is false/ }).check();
  await nextQuestion(page);
  await page.getByLabel(/Write your Short Answer/).fill("Mammals need energy so blood is kept apart.");
  await nextQuestion(page);
  await page.getByLabel(/Write your Long Answer/).fill("Esterification makes an ester.");
  await submitAttempt(page);
}

// Waits until the app's offline copy is stored and answering this page, as
// it is after a Student's first visit. Needs { serviceWorkers: "allow" }.
export async function waitForOfflineCopy(page) {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise((done) => navigator.serviceWorker.addEventListener("controllerchange", done, { once: true }));
    }
  });
}

// The install manifest the page links to, and the addresses an installed
// app uses, resolved the way the browser resolves them: start_url and scope
// against the manifest's address, id against start_url's origin (and
// start_url itself when there is no id). Installing has no on-screen
// controls, so this reads the page's <head> link.
export async function readManifest(page, request) {
  const url = new URL(await page.locator('link[rel="manifest"]').getAttribute("href"), page.url());
  const manifest = await (await request.get(url.href)).json();
  const startUrl = new URL(manifest.start_url, url);
  const installed = {
    opens: startUrl.pathname,
    scope: new URL(manifest.scope, url).pathname,
    identity: manifest.id === undefined ? startUrl.pathname : new URL(manifest.id, startUrl.origin).pathname,
  };
  return { url, manifest, installed };
}
