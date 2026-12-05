import { test, expect } from "@playwright/test";

// The scaffold's placeholder pages, served from dist/ the way Cloudflare serves them.

test("the site root redirects to the Landing Page", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/uttar\/$/);
  await expect(page.getByRole("heading", { name: "Uttar" })).toBeVisible();
});

test("the Landing Page leads to the app", async ({ page }) => {
  await page.goto("/uttar/");
  await page.getByRole("link", { name: "Open the app" }).click();
  await expect(page).toHaveURL(/\/uttar\/app\/$/);
  await expect(page.getByRole("heading", { name: "Uttar" })).toBeVisible();
});

test("the app shows its placeholder with the number of Subjects", async ({ page }) => {
  await page.goto("/uttar/app/");
  await expect(page.getByText("Practice Papers for 29 CBSE Subjects are coming soon.")).toBeVisible();
});

test("a folder URL without its trailing slash still opens", async ({ page }) => {
  await page.goto("/uttar/app");
  await expect(page).toHaveURL(/\/uttar\/app\/$/);
  await expect(page.getByRole("heading", { name: "Uttar" })).toBeVisible();
});
