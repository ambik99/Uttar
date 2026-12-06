import { test, expect } from "@playwright/test";

// The site's addresses, served from dist/ the way Cloudflare serves them.

test("the site root redirects to the Landing Page", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/uttar\/$/);
  await expect(page.getByRole("heading", { name: "Practise your board exam", level: 1 })).toBeVisible();
});

test("the Landing Page leads to the app", async ({ page }) => {
  await page.goto("/uttar/");
  await page.getByRole("link", { name: "Try it in your browser" }).first().click();
  await expect(page).toHaveURL(/\/uttar\/app\/$/);
  await expect(page.getByRole("heading", { name: "Uttar" })).toBeVisible();
});

test("the app opens on the Practice tab", async ({ page }) => {
  await page.goto("/uttar/app/");
  await expect(page.getByRole("heading", { name: "Choose a Subject" })).toBeVisible();
});

test("a folder URL without its trailing slash still opens", async ({ page }) => {
  await page.goto("/uttar/app");
  await expect(page).toHaveURL(/\/uttar\/app\/$/);
  await expect(page.getByRole("heading", { name: "Uttar" })).toBeVisible();
});
