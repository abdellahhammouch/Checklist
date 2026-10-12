import { test, expect } from "@playwright/test";
test("weekly template, learning goals, analytics and theme", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(process.env.HUB_ADMIN!);
  await page.getByLabel("Password").fill(process.env.HUB_PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText(/Welcome back,/)).toBeVisible();
  await page.getByRole("link", { name: "Weekly Planner" }).click();
  await page.getByLabel("Date", { exact: true }).fill("2030-01-07");
  await page.getByRole("button", { name: "Schedule template" }).click();
  await page.getByLabel(/Apply to week/).check();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator("article")).toHaveCount(64);
  await page.getByRole("button", { name: "Mon, Jan 7" }).click();
  await expect(page.locator("article")).toHaveCount(14);
  await page.getByRole("link", { name: "Learning Goals" }).click();
  await page.getByRole("button", { name: "New goal" }).click();
  await page.getByLabel("Title").fill("Explain gradient descent");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Explain gradient descent")).toBeVisible();
  await page.getByRole("link", { name: "Analytics" }).click();
  await expect(page.getByText("Study minutes")).toBeVisible();
  await expect(
    page.locator(".recharts-bar-rectangle path").first(),
  ).toBeVisible();
  await page.getByLabel("Switch theme").click();
  await expect(page.locator("html")).toHaveClass("dark");
  await page.screenshot({ path: "test-results/analytics.png", fullPage: true });
});
