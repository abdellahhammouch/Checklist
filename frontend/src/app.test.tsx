import { afterEach, it, expect, vi } from "vitest";
import { render, screen, cleanup, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { cache } from "./api";
import { Login } from "./Login";
import { Workspace } from "./Workspace";
import { report } from "./Exchange";
import { stats, type Task } from "./model";
const me = {
  first: "Jo",
  last: "Lee",
  id: "1",
  zone: "UTC",
  admin: false,
  targets: {},
};
const task = {
  id: "t",
  title: "Analyse requirements",
  day: new Date().toISOString().slice(0, 10),
  start: "09:00",
  end: "10:00",
  status: "Pending",
  category: "theory",
  owner: "1",
  minutes: 60,
  seconds: 0,
  details: { expected_result: "Design" },
  reflection: { notes: "private" },
} as unknown as Task;
function open(path: string, admin = false) {
  vi.stubGlobal("scrollTo", vi.fn());
  const fetch = vi.fn(async (url: string) =>
    Response.json(
      url.endsWith("/me")
        ? { ...me, admin }
        : url.includes("/tasks?")
          ? [task]
          : url.endsWith("/notifications")
            ? [{ id: "n", title: "News", created: new Date().toISOString() }]
            : url.endsWith("/imports")
              ? [
                  {
                    title: "Read",
                    day: task.day,
                    start: "10:00",
                    end: "11:00",
                    action: "create",
                  },
                ]
              : [],
    ),
  );
  vi.stubGlobal("fetch", fetch);
  render(
    <QueryClientProvider client={cache}>
      <MemoryRouter initialEntries={[path]}>
        <Workspace />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return fetch;
}
afterEach(() => {
  cleanup();
  cache.clear();
  vi.unstubAllGlobals();
});
it("shows login errors without disclosing accounts", async () => {
  render(<Login />);
  const user = userEvent.setup();
  vi.stubGlobal("fetch", async () =>
    Response.json({ detail: "Invalid credentials" }, { status: 401 }),
  );
  await user.type(screen.getByLabelText("Email"), "jo@example.org");
  await user.type(screen.getByLabelText("Password"), "unknown");
  await user.click(screen.getByText("Sign in"));
  expect((await screen.findByRole("alert")).textContent).toBe(
    "Invalid credentials",
  );
  await user.click(screen.getByText("Reset password"));
  await user.type(screen.getByLabelText("One-time code"), "code");
  await user.type(screen.getByLabelText("Password"), "short");
  await user.click(screen.getByRole("button", { name: "Reset password" }));
  await screen.findByText(/at least 12/);
});
it("renders personal metrics and checks off a task", async () => {
  const fetch = open("/");
  await screen.findByText("Welcome back, Jo");
  expect(screen.queryByText("Personal workspace")).toBeNull();
  await userEvent.click(screen.getByLabelText("Complete Analyse requirements"));
  expect(fetch).toHaveBeenCalledWith(
    "/api/v1/tasks/t",
    expect.objectContaining({
      method: "PATCH",
      body: '{"status":"Completed"}',
    }),
  );
});
it("shows team navigation to administrators", async () => {
  open("/team-overview", true);
  await screen.findByText("Members");
});
it("marks messages read", async () => {
  const fetch = open("/notifications");
  await userEvent.click(await screen.findByText("Mark read"));
  expect(fetch).toHaveBeenCalledWith(
    "/api/v1/notifications/n",
    expect.objectContaining({ method: "PATCH" }),
  );
});
it("requires preview before import", async () => {
  open("/import-export");
  const field = await screen.findByLabelText("Plan JSON");
  await userEvent.type(field, "oops");
  await userEvent.click(screen.getByText("Preview plan"));
  await screen.findByRole("alert");
  await userEvent.clear(field);
  await userEvent.type(field, "{{}");
  await userEvent.click(screen.getByText("Preview plan"));
  await waitFor(() => expect(screen.getByText("Confirm import")).toBeTruthy());
});
it("excludes rest and private notes from shared output", () => {
  expect(
    stats([
      task,
      { ...task, category: "break" },
      { ...task, status: "Cancelled" },
    ]).total,
  ).toBe(1);
  for (const f of ["csv", "md", "txt", "json"])
    expect(report([task], [], [], f, ["tasks"], "Test")).not.toContain(
      "private",
    );
});
