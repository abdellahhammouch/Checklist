import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
const click = (p: Page, n: string) => button(p, n).click();
async function login(p: Page, email: string, password: string) {
  await p.getByLabel("Email", { exact: true }).fill(email);
  await p.getByLabel("Password", { exact: true }).fill(password);
  await click(p, "Sign in");
  await expect(p.getByRole("heading", { name: /Welcome back,/ })).toBeVisible();
}
test("two workspaces, scheduling, assistance, reminders and learning loop", async ({
  page: a,
  browser,
}) => {
  const id = randomUUID().slice(0, 8),
    email = id + "@example.org",
    password = randomUUID();
  const b = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await a.goto("/login");
  await login(a, process.env.HUB_ADMIN!, process.env.HUB_PASSWORD!);
  await a.goto("/members");
  await click(a, "Invite collaborator");
  await a.getByLabel("Email", { exact: true }).fill(email);
  await click(a, "Create invitation");
  const invite = await a.getByLabel(/Private invitation link/).inputValue();
  await b.goto(invite);
  await b.getByLabel("First name").fill("Student" + id);
  await b.getByLabel("Password", { exact: true }).fill(password);
  await click(b, "Accept invitation");
  await login(b, email, password);
  await a.goto("/my-projects");
  await click(a, "New project");
  await a.getByLabel("Title", { exact: true }).fill("API " + id);
  await a.getByLabel("Invite Student" + id).check();
  await click(a, "Save");
  await expect(a.getByText("API " + id, { exact: true })).toBeVisible();
  await a.goto("/team-overview");
  await click(a, "Assign task");
  const dialog = a.getByRole("dialog");
  await dialog.getByLabel("Title").fill("Build " + id);
  await dialog.locator("[name=owner]").selectOption({ label: "Student" + id });
  await dialog.locator("[name=project]").selectOption({ label: "API " + id });
  await click(a, "Create task");
  await expect(dialog).toHaveCount(0);
  await b.goto("/my-day");
  await click(b, "Start");
  await expect(button(b, "Pause")).toBeVisible();
  await b.reload();
  await expect(button(b, "Pause")).toBeVisible();
  await b.getByLabel("Complete Build " + id).click();
  await expect(b.getByLabel("Complete Build " + id)).toBeChecked();
  await expect(b.locator("article")).toContainText("Completed");
  await a.goto("/member-progress");
  await expect(
    a.locator("article").filter({ hasText: "Build " + id }),
  ).toContainText("Completed");
  await a.screenshot({ path: "test-results/team.png" });
  await click(b, "Actions for Build " + id);
  await click(b, "Report blocker");
  await b.getByLabel("Title", { exact: true }).fill("Dependency " + id);
  await b.getByLabel("Description").fill("Which version?");
  await b.getByLabel(/Request assistance/).check();
  await click(b, "Report blocker");
  await expect(b.getByText("Dependency " + id)).toBeVisible();
  expect(
    await b.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await b.screenshot({ path: "test-results/phone.png", fullPage: true });
  await a.goto("/notifications");
  await expect(a.getByText("Dependency " + id)).toBeVisible();
  await a.goto("/blockers");
  await a
    .locator("section")
    .filter({ hasText: "Dependency " + id })
    .getByText("Respond")
    .click();
  await a.getByLabel("Message").fill("See requirements");
  await click(a, "Save");
  await expect(a.getByText(/See requirements/).first()).toBeVisible();
  await b.goto("/import-export");
  await b
    .getByLabel("Plan JSON")
    .fill(readFileSync("public/daily.json", "utf8"));
  await click(b, "Preview plan");
  await click(b, "Confirm import");
  await expect(b.getByText(/1 changes/)).toBeVisible();
  await b.goto("/daily-reviews");
  await click(b, "Review day");
  await b.getByLabel("Lessons").fill("Private review text");
  await b.getByLabel("State").selectOption("Submitted");
  await click(b, "Save");
  await expect(b.getByText(/Private review text/)).toBeVisible();
  await b.goto("/import-export");
  await expect(b.getByLabel("Report preview")).not.toHaveValue(
    /Private review text/,
  );
  const dl = b.waitForEvent("download");
  await click(b, "Download report");
  expect((await dl).suggestedFilename()).toContain("progress");
  const headers = { "X-Hub": "1" };
  const priv = await a.request.post("/api/v1/tasks?allow_overlap=true", {
    headers,
    data: { title: "Private", day: "2029-01-01", start: "09:00", end: "10:00" },
  });
  expect(priv.ok()).toBeTruthy();
  expect(
    (
      await b.request.patch("/api/v1/tasks/" + (await priv.json()), {
        headers,
        data: { status: "Completed" },
      })
    ).status(),
  ).toBe(404);
  const now = new Date();
  const zone = Array.from(
    { length: 25 },
    (_, i) => "Etc/GMT" + (i > 12 ? "+" : "") + (i - 12),
  ).find(
    (z) =>
      new Intl.DateTimeFormat("en-GB", { hour: "2-digit", timeZone: z }).format(
        now,
      ) === "14",
  )!;
  const day = new Intl.DateTimeFormat("sv-SE", { timeZone: zone }).format(now);
  expect(
    (
      await b.request.put("/api/v1/users/me", {
        headers,
        data: {
          first: "Student" + id,
          last: "",
          email,
          language: "en",
          zone,
          preferences: {},
        },
      })
    ).ok(),
  ).toBeTruthy();
  expect(
    (
      await b.request.post("/api/v1/tasks?allow_overlap=true", {
        headers,
        data: { title: "Late " + id, day, start: "11:00", end: "12:00" },
      })
    ).ok(),
  ).toBeTruthy();
  await expect
    .poll(
      async () =>
        (
          (await (await b.request.get("/api/v1/notifications")).json()) as {
            message: string;
          }[]
        ).filter((n) => n.message.includes("Late " + id)).length,
      { timeout: 85000, intervals: [3000] },
    )
    .toBe(1);
  await b.close();
});
