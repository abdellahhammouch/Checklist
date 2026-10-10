export interface User {
  id: string;
  email: string;
  first: string;
  last: string;
  admin: boolean;
  active: boolean;
  zone: string;
  language: string;
  created: string;
  preferences: Prefs;
  templates: Record<string, string>;
  targets: Record<string, number>;
}
export interface Prefs {
  quiet_start: string;
  quiet_end: string;
  delay: number;
  disabled: string[];
  escalation: boolean;
}
export interface Item {
  id: string;
  title: string;
  shared: boolean;
  owner: string;
  status: string;
  details: Record<string, string>;
  updated: string;
  created: string;
  day: string;
  kind: string;
}
export interface Project extends Item {
  collaborators: string[];
  deadline: string;
  start: string;
}
export interface Task extends Omit<Item, "details"> {
  start: string;
  end: string;
  zone: string;
  priority: string;
  category: string;
  minutes: number;
  seconds: number;
  running: boolean;
  overdue: boolean;
  project: string;
  creator: string;
  details: {
    description: string;
    skills: string[];
    completion_criteria: string[];
    expected_result: string;
    subtasks: string[];
    done: string[];
    resources: string;
    learning_method: string;
  };
  reflection?: Record<string, string>;
}
export interface Notice extends Item {
  message: string;
  sender: string;
  read: string;
  target: string;
}
export interface Block extends Item {
  task: string;
  replies: { message: string; owner: string; created: string }[];
}
export const categories =
  "project_development theory mathematics machine_learning deep_learning generative_ai software_engineering data_engineering mlops testing debugging research documentation english french code_review portfolio interview_preparation meeting break other".split(
    " ",
  );
export const priorities = ["low", "medium", "high", "critical"];
export const statuses = [
  "Pending",
  "In progress",
  "Completed",
  "Blocked",
  "Postponed",
  "Cancelled",
];
export function shift(day: string, n: number) {
  const d = new Date(day + "T12:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const monday = (d: string) =>
  shift(d, -((new Date(d + "T12:00Z").getUTCDay() + 6) % 7));
export const pretty = (d: string) =>
  new Date(d + "T12:00").toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
export function stats(tasks: Task[]) {
  const work = tasks.filter(
    (t) => t.category !== "break" && t.status !== "Cancelled",
  );
  const count = (s: string) => work.filter((t) => t.status === s).length;
  const total = work.length,
    done = count("Completed");
  return {
    total,
    done,
    remaining: total - done,
    blocked: count("Blocked"),
    postponed: count("Postponed"),
    overdue: work.filter((t) => t.overdue).length,
    planned: work.reduce((a, t) => a + t.minutes, 0),
    actual: Math.round(work.reduce((a, t) => a + t.seconds, 0) / 60),
    percent: total ? Math.round((100 * done) / total) : 0,
  };
}
export const duration = (m: number) =>
  m < 60 ? m + "m" : Math.floor(m / 60) + "h " + (m % 60) + "m";
export const name = (u?: User) => (u ? u.first + " " + u.last : "System");
export const lines = (s?: string) =>
  s
    ?.split("\n")
    .map((x) => x.trim())
    .filter(Boolean) ?? [];
export const value = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
export const details = (f: FormData, keys: string[]) =>
  Object.fromEntries(keys.map((k) => [k, value(f, k)]));
export const clean = (k: string) =>
  k.replaceAll("_", " ").replace(/^./, (s) => s.toUpperCase());
