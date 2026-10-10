import { QueryClient } from "@tanstack/react-query";
export const cache = new QueryClient({
  defaultOptions: { queries: { retry: false, refetchInterval: 30000 } },
});
export async function api<T = unknown>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const r = await fetch("/api/v1/" + path, {
    method,
    headers: { "X-Hub": "1", "Content-Type": "application/json" },
    body: method === "GET" ? undefined : JSON.stringify(body ?? {}),
  });
  if (
    r.status === 401 &&
    path !== "auth/login" &&
    !location.pathname.startsWith("/login")
  )
    location.replace("/login");
  const value = await r.json().catch(() => null);
  if (!r.ok)
    throw Error(value?.detail || "Request failed. Check your connection.");
  return value;
}
export const personal = [
  "Overview",
  "My Day",
  "Weekly Planner",
  "My Projects",
  "My Tasks",
  "Calendar",
  "Learning Goals",
  "Daily Reviews",
  "Analytics",
  "Notifications",
  "Import / Export",
  "Settings",
];
export const team = [
  "Team Overview",
  "Members",
  "Team Schedule",
  "Member Progress",
  "Blockers",
  "Shared Objectives",
  "Announcements",
  "Team Analytics",
  "Administration Settings",
  "Activity Logs",
];
export const slug = (v: string) =>
  "/" + v.toLowerCase().replace(/[^a-z]+/g, "-");
