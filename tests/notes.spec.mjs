import { test, expect } from "@playwright/test";
import { APP, tab } from "./helpers.mjs";

// The Notes tab (docs/feature-inventory.md: Chapter Notes): checked notes from
// content/notes/, Elaborate, Coming Soon, Report a Mistake and Save for Offline.

const COMING_SOON = "Notes for this chapter are coming soon.";
const ELECTRICITY = "Ch 11: Electricity";
const LIGHT = "Ch 9: Light – Reflection and Refraction";

const notesPanel = (page) => page.getByRole("tabpanel", { name: "Notes" });

async function openSubject(page, name, schoolClass = "10") {
  await page.goto(APP);
  await tab(page, "Notes").click();
  if (schoolClass === "12") await notesPanel(page).getByRole("radio", { name: "Class 12" }).check();
  await notesPanel(page).getByRole("button", { name, exact: true }).click();
  await expect(notesPanel(page).getByRole("heading", { name, level: 2 })).toBeVisible();
}

const chapterList = (page) => notesPanel(page).getByRole("list", { name: /Chapters$/ });
const openChapter = (page, chapter) => chapterList(page).getByRole("button", { name: chapter }).click();
const topicHeading = (page, name) => notesPanel(page).getByRole("heading", { name, level: 3 });

test.describe("the checked Chapter Notes", () => {
  test("Science has notes for all 13 Chapters", async ({ page }) => {
    await openSubject(page, "Science");
    await expect(notesPanel(page)).toContainText("13 Chapters • 13 with notes");
    const items = chapterList(page).getByRole("listitem");
    await expect(items).toHaveCount(13);
    await expect(items.filter({ hasText: /Notes$/ })).toHaveCount(13);
  });

  test("Mathematics (Standard) marks its Chapter with notes and every other Chapter as coming soon", async ({ page }) => {
    await openSubject(page, "Mathematics (Standard)");
    await expect(notesPanel(page)).toContainText("14 Chapters • 1 with notes");
    const items = chapterList(page).getByRole("listitem");
    await expect(items.filter({ hasText: /Notes$/ })).toHaveText(["Ch 8: Introduction to TrigonometryNotes"]);
    await expect(items.filter({ hasText: /Coming soon$/ })).toHaveCount(13);
  });

  test("Electricity shows its Topic with a definition, formulas, a worked example, a marking tip and its Diagram", async ({ page }) => {
    await openSubject(page, "Science");
    await openChapter(page, ELECTRICITY);
    await expect(topicHeading(page, "Ohm's Law & V–I Characteristics")).toBeVisible();
    const panel = notesPanel(page);
    await expect(panel).toContainText("Topic 1 of 1");
    await expect(panel.getByText("Resistivity (ρ)")).toBeVisible();
    await expect(panel.getByRole("listitem").filter({ hasText: "R = ρ (L / A)" })).toBeVisible();
    await expect(panel).toContainText("4ρL/A = 4R = 48 Ω");
    await expect(panel).toContainText("The slope of a V–I graph");

    const diagram = panel.getByRole("img", { name: "Circuit Diagram for Ohm's Law Verification & Linear V-I Graph." });
    await expect(diagram).toBeVisible();
    await expect(diagram.getByText("Slope = R")).toBeVisible();
  });

  test("Light has 2 Topics, each with its Diagram", async ({ page }) => {
    await openSubject(page, "Science");
    await openChapter(page, LIGHT);
    const panel = notesPanel(page);
    await expect(panel).toContainText("Topic 1 of 2");
    await expect(topicHeading(page, "Image Formation by a Concave Mirror (Object beyond C)")).toBeVisible();
    await expect(panel.getByRole("img", { name: /Concave Mirror forming a real, inverted image/ })).toBeVisible();

    await panel.getByRole("button", { name: "Next Topic" }).click();
    await expect(panel).toContainText("Topic 2 of 2");
    await expect(topicHeading(page, "Refraction Through a Rectangular Glass Slab & Snell's Law")).toBeVisible();
    await expect(panel.getByRole("img", { name: /Refraction & Lateral Displacement/ })).toBeVisible();

    await panel.getByRole("navigation", { name: "Topics" }).getByRole("button", { name: /Concave Mirror/ }).click();
    await expect(panel).toContainText("Topic 1 of 2");
  });

  test("Mathematics (Standard) has Introduction to Trigonometry with its Diagram", async ({ page }) => {
    await openSubject(page, "Mathematics (Standard)");
    await expect(notesPanel(page)).toContainText("14 Chapters • 1 with notes");
    await openChapter(page, "Ch 8: Introduction to Trigonometry");
    await expect(topicHeading(page, "Trigonometric Ratios & Fundamental Identities")).toBeVisible();
    await expect(notesPanel(page).getByRole("img", { name: /Right Triangle Reference/ })).toBeVisible();
  });

  test("Elaborate shows the Topic's deeper section and hides it again", async ({ page }) => {
    await openSubject(page, "Science");
    await openChapter(page, ELECTRICITY);
    const panel = notesPanel(page);
    const elaborate = panel.getByRole("button", { name: "Elaborate" });
    await expect(elaborate).toHaveAttribute("aria-expanded", "false");
    await expect(panel.getByText("Quick Revision")).toBeHidden();

    await elaborate.click();
    const section = panel.getByRole("region", { name: "Elaborate: Ohm's Law & V–I Characteristics" });
    await expect(section).toBeVisible();
    for (const part of ["Step by Step", "Worked Examples, Easy to Hard", "Common Mistakes", "Quick Revision"]) {
      await expect(section.getByRole("heading", { name: part })).toBeVisible();
    }
    await expect(section).toContainText("ρ = RA / L = (0.034 × 1 × 10⁻⁶) / 2 = 1.7 × 10⁻⁸ Ω m.");

    await panel.getByRole("button", { name: "Hide Elaborate" }).click();
    await expect(section).toBeHidden();
  });
});

test.describe("Coming Soon", () => {
  test("a Chapter without notes says its notes are coming soon", async ({ page }) => {
    await openSubject(page, "Mathematics (Standard)");
    await openChapter(page, "Ch 1: Real Numbers");
    await expect(notesPanel(page).getByText(COMING_SOON)).toBeVisible();
    await expect(notesPanel(page).getByRole("button", { name: "Elaborate" })).toHaveCount(0);
  });

  test("a Subject with no notes yet lists every Chapter as coming soon and offers nothing to save", async ({ page }) => {
    await openSubject(page, "Information Technology");
    await expect(chapterList(page).getByRole("listitem").filter({ hasText: /Coming soon$/ })).toHaveCount(9);
    await expect(notesPanel(page).getByRole("button", { name: "Save this subject for offline" })).toHaveCount(0);
  });

  test("a Hindi Chapter is listed in Devanagari and says coming soon", async ({ page }) => {
    await openSubject(page, "Hindi Course A");
    await openChapter(page, "क्षितिज पाठ 1: सूरदास के पद");
    await expect(notesPanel(page).getByRole("heading", { name: "क्षितिज पाठ 1: सूरदास के पद" })).toBeVisible();
    await expect(notesPanel(page).getByText(COMING_SOON)).toBeVisible();
  });

  test("a notes file that fails the schema shows coming soon and is reported in the console", async ({ page }) => {
    const errors = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await page.route("**/uttar/notes/10-science/ch-11-electricity.json", (route) =>
      route.fulfill({ contentType: "application/json", body: JSON.stringify({ version: 1, subjectId: "10-science", topics: "none" }) }),
    );
    await openSubject(page, "Science");
    await openChapter(page, ELECTRICITY);
    await expect(notesPanel(page).getByText(COMING_SOON)).toBeVisible();
    expect(errors.join("\n")).toContain("Ch 11: Electricity");
  });

  test("a notes file that isn't JSON shows coming soon and is reported in the console", async ({ page }) => {
    const errors = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await page.route("**/uttar/notes/10-science/ch-11-electricity.json", (route) => route.fulfill({ contentType: "text/html", body: "<!doctype html><p>oops" }));
    await openSubject(page, "Science");
    await openChapter(page, ELECTRICITY);
    await expect(notesPanel(page).getByText(COMING_SOON)).toBeVisible();
    expect(errors.join("\n")).toContain("ch-11-electricity.json");
  });
});

test("Report a mistake opens an email naming the Class, Subject and Chapter", async ({ page }) => {
  await openSubject(page, "Science");
  await openChapter(page, ELECTRICITY);
  const href = await notesPanel(page).getByRole("link", { name: "Report a mistake" }).getAttribute("href");
  expect(href).toMatch(/^mailto:/);
  const url = new URL(href);
  expect(url.searchParams.get("subject")).toBe("Uttar: mistake in Class 10 Science, Ch 11: Electricity");
  expect(url.searchParams.get("body")).toContain("Chapter: Ch 11: Electricity");
});

test.describe("Save for Offline", () => {
  test("a saved Subject's notes open with the network off, even a Chapter not opened before", async ({ page, context }) => {
    await openSubject(page, "Science");
    await notesPanel(page).getByRole("button", { name: "Save this subject for offline" }).click();
    await expect(notesPanel(page).getByRole("button", { name: "Saved for offline ✓" })).toBeVisible();
    await expect(page.getByRole("status")).toContainText("Saved 13 Chapters of Science for offline.");

    await context.setOffline(true);
    await notesPanel(page).getByRole("button", { name: "← All Subjects" }).click();
    await notesPanel(page).getByRole("button", { name: "Science", exact: true }).click();
    await expect(notesPanel(page)).toContainText("13 Chapters • 13 with notes");
    await openChapter(page, LIGHT);
    await expect(topicHeading(page, "Image Formation by a Concave Mirror (Object beyond C)")).toBeVisible();
    await expect(notesPanel(page).getByRole("img", { name: /Concave Mirror/ })).toBeVisible();
  });

  test("a Chapter is kept once it has been opened", async ({ page, context }) => {
    await openSubject(page, "Science");
    await openChapter(page, ELECTRICITY);
    await expect(topicHeading(page, "Ohm's Law & V–I Characteristics")).toBeVisible();

    await context.setOffline(true);
    await notesPanel(page).getByRole("button", { name: "← Science Chapters" }).click();
    await openChapter(page, ELECTRICITY);
    await expect(topicHeading(page, "Ohm's Law & V–I Characteristics")).toBeVisible();
  });

  test("saving while offline says so and saves nothing", async ({ page, context }) => {
    await openSubject(page, "Science");
    await context.setOffline(true);
    await notesPanel(page).getByRole("button", { name: "Save this subject for offline" }).click();
    await expect(page.getByRole("status")).toContainText("Couldn't save the notes");
    await expect(notesPanel(page).getByRole("button", { name: "Save this subject for offline" })).toBeEnabled();
  });
});

test.describe("on a phone 360px wide", () => {
  test.use({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true });

  test("a Chapter's notes, Diagram and Elaborate fit without scrolling sideways", async ({ page }) => {
    const sideways = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    await openSubject(page, "Science");
    expect(await sideways()).toBe(0);
    await openChapter(page, LIGHT);
    await notesPanel(page).getByRole("button", { name: "Elaborate" }).click();
    await expect(notesPanel(page).getByRole("img", { name: /Concave Mirror/ })).toBeVisible();
    expect(await sideways()).toBe(0);
  });
});
