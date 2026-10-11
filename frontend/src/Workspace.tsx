import { lazy, useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  NavLink,
  Link,
  useLocation,
  useNavigate,
  Navigate,
} from "react-router-dom";
import {
  LayoutDashboard,
  Sun,
  CalendarDays,
  FolderKanban,
  ListChecks,
  Calendar,
  Target,
  NotebookPen,
  ChartNoAxesCombined,
  Bell,
  ArrowLeftRight,
  Settings2,
  Users,
  UsersRound,
  CalendarClock,
  ChartColumn,
  Flag,
  Goal,
  Megaphone,
  ChartPie,
  Sliders,
  History,
  Menu,
  Moon,
  Plus,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  LogOut,
  ArrowUpRight,
  Upload,
  Download,
  Clock3,
} from "lucide-react";
import { api, personal, team, slug } from "./api";
import { Brand } from "./Login";
import { Metrics, Timeline, ProjectForm, TaskForm, Week } from "./Planning";
import {
  Blockers,
  Avatar,
  Members,
  Notifications,
  Report,
  Compose,
  Cards,
  Settings,
  stamp,
} from "./Team";
const Analytics = lazy(() =>
  import("./Learning").then((m) => ({ default: m.Analytics })),
);
const Learning = lazy(() =>
  import("./Learning").then((m) => ({ default: m.Learning })),
);
import { Importer, Exporter, Review } from "./Exchange";
import { Modal, Check, Field, run, Empty } from "./ui";
import {
  type Task,
  type Project,
  type User,
  type Block,
  type Item,
  type Notice,
  stats,
  monday,
  shift,
  duration,
  pretty,
  priorities,
  statuses,
  details,
  name,
} from "./model";

const icons = [
  LayoutDashboard,
  Sun,
  CalendarDays,
  FolderKanban,
  ListChecks,
  Calendar,
  Target,
  NotebookPen,
  ChartNoAxesCombined,
  Bell,
  ArrowLeftRight,
  Settings2,
  Users,
  UsersRound,
  CalendarClock,
  ChartColumn,
  Flag,
  Goal,
  Megaphone,
  ChartPie,
  Sliders,
  History,
];
const all = [...personal, ...team];
function useData<T>(path: string, enabled = true) {
  return useQuery({ queryKey: [path], queryFn: () => api<T>(path), enabled });
}
export function Workspace() {
  const account = useData<User>("users/me");
  if (account.error) return <p role="alert">{account.error.message}</p>;
  if (!account.data) return <div className="skeleton">Opening workspace…</div>;
  return <Hub me={account.data} />;
}
type Log = {
  actor: string;
  action: string;
  target: string;
  created: string;
  id: string;
};
function Hub({ me }: { me: User }) {
  const { pathname } = useLocation(),
    go = useNavigate();
  const page = all.find((v) => slug(v) === pathname) || "Overview",
    admin = team.includes(page) && me.admin;
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: me.zone }).format(
    new Date(),
  );
  const [day, date] = useState(today),
    [until, end] = useState(today),
    [mobile, toggle] = useState(false),
    [modal, show] = useState(""),
    [task, pick] = useState<Task>(),
    [project, edit] = useState<Project>(),
    [owner, who] = useState(""),
    [recipient, to] = useState(""),
    [kind, type] = useState(""),
    [toast, notify] = useState(""),
    [dark, theme] = useState(localStorage.theme === "dark");
  const [status, setStatus] = useState(""),
    [priority, setPriority] = useState(""),
    [pid, setProject] = useState(""),
    [late, setLate] = useState(false);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.theme = dark ? "dark" : "light";
  }, [dark]);
  useEffect(() => {
    let timer: number;
    function handle(e: Event) {
      notify((e as CustomEvent).detail);
      clearTimeout(timer);
      timer = window.setTimeout(() => notify(""), 5000);
    }
    window.addEventListener("toast", handle);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("toast", handle);
    };
  }, []);
  useEffect(() => {
    toggle(false);
    setStatus("");
    setPriority("");
    setProject("");
    setLate(false);
    if (!admin) who("");
    window.scrollTo(0, 0);
  }, [pathname, admin]);
  const suffix = "?team=" + admin;
  const members = useData<User[]>("members"),
    projects = useData<Project[]>("projects"),
    notifications = useData<Notice[]>("notifications"),
    blocks = useData<Block[]>("blockers" + suffix),
    records = useData<Item[]>("records" + suffix),
    templates = useData<Record<string, string>>("schedule-templates"),
    logs = useData<Log[]>("audit-logs", admin);
  const fullHistory = ["My Projects", "Import / Export"].includes(page);
  const queryDate = ["Overview", "Team Overview"].includes(page) ? today : day;
  const from = fullHistory ? "0001-01-01" : monday(queryDate);
  const through = fullHistory
    ? "9999-12-31"
    : [
        shift(from, 6),
        page.endsWith("Analytics") || page === "My Tasks" ? until : queryDate,
      ].sort()[1];
  const tasks = useQuery({
    queryKey: ["tasks", admin, from, through],
    queryFn: async () => {
      const result: Task[] = [];
      for (;;) {
        const rows = await api<Task[]>(
          "tasks" +
            suffix +
            "&start=" +
            from +
            "&end=" +
            through +
            "&offset=" +
            result.length,
        );
        result.push(...rows);
        if (rows.length < 500) return result;
      }
    },
  });
  if (team.includes(page) && !me.admin) return <Navigate to="/" replace />;
  const queries = [
    members,
    projects,
    notifications,
    blocks,
    records,
    tasks,
    templates,
    ...(admin ? [logs] : []),
  ];
  const error = queries.find((q) => q.error)?.error;
  if (error)
    return (
      <main role="alert">
        {error.message}
        <button onClick={() => location.reload()}>Retry</button>
      </main>
    );
  if (queries.some((q) => q.isLoading))
    return <div className="skeleton">Loading your schedule…</div>;
  const users = members.data || [],
    items = tasks.data || [],
    notes = records.data || [],
    problems = blocks.data || [],
    inbox = notifications.data || [],
    unread = inbox.filter((n) => !n.read).length;
  const analytics = page.endsWith("Analytics"),
    week = ["Weekly Planner", "Calendar"].includes(page),
    overview = page === "Overview",
    teamHome = page === "Team Overview";
  const active = overview || teamHome ? today : day;
  const start = week ? monday(active) : active,
    finish = week
      ? shift(start, 6)
      : analytics || page === "My Tasks"
        ? until
        : active;
  const range = items.filter((t) => t.day >= start && t.day <= finish);
  const filtered = range.filter(
    (t) =>
      (!admin || !owner || t.owner === owner) &&
      (!status || t.status === status) &&
      (!priority || t.priority === priority) &&
      (!pid || t.project === pid) &&
      (!late || t.overdue),
  );
  const ctx = {
    day: active,
    me,
    team: admin,
    owner,
    members: users,
    projects: projects.data || [],
  };
  const s = stats(range),
    current = range.find((t) => t.status === "In progress"),
    next = range.find((t) => t.status === "Pending" && !t.overdue);
  const visibleProjects = ctx.projects.filter((p) =>
    admin ? p.shared : p.owner === me.id || p.collaborators.includes(me.id),
  );
  const deadlines = visibleProjects.filter(
    (p) => p.deadline && !["Delivered", "Archived"].includes(p.status),
  );
  const close = () => {
    show("");
    pick(undefined);
    edit(undefined);
  };
  const report = (t?: Task) => {
    pick(t);
    show("block");
  };
  const send = (id: string, k: string) => {
    to(id);
    type(k);
    show("send");
  };
  const nav = (d: string) => {
    date(d);
    if (d > until) end(d);
  };
  const checklist = [
    "My Day",
    "My Tasks",
    "Member Progress",
    "Team Schedule",
  ].includes(page);
  const timeline = (
    <Timeline
      ctx={ctx}
      tasks={filtered}
      dates={start !== finish}
      report={report}
    />
  );
  const links = admin ? team : personal;
  const activity = logs.data || [];
  return (
    <div className="layout">
      {mobile && (
        <button
          aria-label="Close menu"
          className="veil"
          onClick={() => toggle(false)}
        />
      )}
      <aside className={mobile ? "open" : ""}>
        <Brand />
        {me.admin && (
          <Link className="switch" to={admin ? "/overview" : "/team-overview"}>
            <UsersRound />
            {admin ? "Team workspace" : "Personal workspace"}
            <ChevronsUpDown />
          </Link>
        )}
        <nav>
          {links.map((v, i) => {
            const Icon = icons[all.indexOf(v)];
            return (
              <div key={v}>
                {(i === 0 || i === 6 || i === 9) && (
                  <small>
                    {admin
                      ? ["Team", "Communication", "System"][
                          i === 0 ? 0 : i === 6 ? 1 : 2
                        ]
                      : i === 0
                        ? "Workspace"
                        : i === 6
                          ? "Learning"
                          : "Account"}
                  </small>
                )}
                <NavLink className={page === v ? "active" : ""} to={slug(v)}>
                  <Icon />
                  {v}
                  {v === "Notifications" && !!unread && <b>{unread}</b>}
                </NavLink>
              </div>
            );
          })}
        </nav>
        <Link to="/settings" className="user">
          <Avatar u={me} />
          <span>
            {name(me)}
            <small>{me.admin ? "Administrator" : "Collaborator"}</small>
          </span>
        </Link>
      </aside>
      <div className="body">
        <header>
          <div className="row">
            <button
              className="mobile"
              aria-label="Menu"
              onClick={() => toggle(true)}
            >
              <Menu />
            </button>
            <b>{page}</b>
            <span className="desktop">{pretty(today)}</span>
          </div>
          <div className="row">
            <button aria-label="Switch theme" onClick={() => theme(!dark)}>
              {dark ? <Sun /> : <Moon />}
            </button>
            <Link
              aria-label="Notifications"
              className="bell"
              to="/notifications"
            >
              <Bell />
              {!!unread && <b>{unread}</b>}
            </Link>
            <details className="profile">
              <summary aria-label="Profile menu">
                <Avatar u={me} />
              </summary>
              <section>
                <Link to="/settings">Settings</Link>
                <button
                  onClick={async () => {
                    await api("auth/logout", "POST");
                    location.replace("/login");
                  }}
                >
                  <LogOut />
                  Sign out
                </button>
              </section>
            </details>
          </div>
        </header>
        <main key={page}>
          <div className="between heading">
            <div>
              <h1>{overview ? "Welcome back, " + me.first : page}</h1>
              <p>
                {overview
                  ? "Here’s your study plan for today."
                  : teamHome
                    ? "Shared progress only. Missing updates do not imply inactivity."
                    : week
                      ? pretty(start) + " – " + pretty(finish)
                      : admin
                        ? "Team workspace"
                        : me.zone}
              </p>
            </div>
            {(overview || teamHome || checklist || week) && (
              <button className="primary" onClick={() => show("task")}>
                <Plus />
                {admin ? "Assign task" : "New task"}
              </button>
            )}
            {page === "My Projects" && (
              <button className="primary" onClick={() => show("project")}>
                <Plus />
                New project
              </button>
            )}
          </div>
          {(week ||
            analytics ||
            checklist ||
            ["Daily Reviews", "Import / Export", "Learning Goals"].includes(
              page,
            )) && (
            <div className="row toolbar">
              <button
                aria-label="Previous"
                onClick={() => nav(shift(day, week ? -7 : -1))}
              >
                <ChevronLeft />
              </button>
              <input
                aria-label="Date"
                type="date"
                value={day}
                onChange={(e) => e.target.value && nav(e.target.value)}
              />
              <button
                aria-label="Next"
                onClick={() => nav(shift(day, week ? 7 : 1))}
              >
                <ChevronRight />
              </button>
              <button
                onClick={() => {
                  nav(today);
                  end(today);
                }}
              >
                Today
              </button>
              {(analytics || page === "My Tasks") && (
                <>
                  <span>to</span>
                  <input
                    type="date"
                    aria-label="Through"
                    min={day}
                    value={until}
                    onChange={(e) => end(e.target.value)}
                  />
                  <button
                    onClick={() => {
                      date(monday(day));
                      end(shift(monday(day), 6));
                    }}
                  >
                    Week
                  </button>
                  <button
                    onClick={() => {
                      const d = day.slice(0, 8) + "01";
                      date(d);
                      end(shift(shift(d, 32).slice(0, 8) + "01", -1));
                    }}
                  >
                    Month
                  </button>
                </>
              )}
            </div>
          )}
          {(overview || teamHome || week || page === "My Day") && (
            <Metrics tasks={range} />
          )}
          {(overview || week || page === "My Day" || teamHome) && (
            <section className="progress">
              <div className="between">
                <h3>
                  {week ? "Weekly" : "Daily"} progress · {s.percent}%
                </h3>
                <span>
                  <Clock3 />
                  {duration(s.actual)} recorded / {duration(s.planned)} planned
                </span>
              </div>
              <progress value={s.percent} max="100" />
            </section>
          )}
          {(overview || teamHome) && (
            <div className="row quick">
              {overview ? (
                <>
                  <Link to="/import-export">
                    <Upload />
                    Import plan
                  </Link>
                  <button onClick={() => report()} disabled={!range.length}>
                    <Flag />
                    Report blocker
                  </button>
                  <button onClick={() => show("review")}>
                    <NotebookPen />
                    Daily review
                  </button>
                  <Link to="/import-export">
                    <Download />
                    Export report
                  </Link>
                </>
              ) : (
                <>
                  <b>{users.filter((u) => u.active).length} active members</b>
                  <Link to="/blockers">
                    {
                      problems.filter((b) =>
                        ["Open", "Investigating"].includes(b.status),
                      ).length
                    }{" "}
                    unresolved blockers
                  </Link>
                  <button onClick={() => send("", "announcement")}>
                    Announcement
                  </button>
                </>
              )}
            </div>
          )}
          {overview && (
            <div className="dashboard">
              <section>
                <div className="between">
                  <h2>Today’s timeline</h2>
                  <Link to="/my-day">
                    My Day <ArrowUpRight />
                  </Link>
                </div>
                {timeline}
              </section>
              <div className="stack">
                <section className="focus">
                  <h3>Current focus</h3>
                  <h2>{current?.title || next?.title || "No pending tasks"}</h2>
                  {current && <p>Up next · {next?.title || "—"}</p>}
                  {(current || next) && !(current || next)?.running && (
                    <button
                      onClick={() =>
                        run("tasks/" + (current || next)?.id, "PATCH", {
                          timer: "start",
                        })
                      }
                    >
                      Start focus
                    </button>
                  )}
                </section>
                <section>
                  <h3>Learning goals</h3>
                  {notes
                    .filter(
                      (r) =>
                        ["goal", "objective"].includes(r.kind) &&
                        r.day === today,
                    )
                    .map((r) => (
                      <p key={r.id}>{r.title}</p>
                    ))}
                  <Link to="/learning-goals">
                    Manage goals <ArrowUpRight />
                  </Link>
                </section>
                <section>
                  <h3>Upcoming deadlines</h3>
                  {!deadlines.length && <p>No deadlines yet</p>}
                  {deadlines.slice(0, 4).map((p) => (
                    <p key={p.id}>
                      {p.title} · {p.deadline}
                    </p>
                  ))}
                </section>
                <section>
                  <h3>Latest notifications</h3>
                  {inbox.slice(0, 3).map((n) => (
                    <p key={n.id}>{n.title}</p>
                  ))}
                  <Link to="/notifications">
                    View inbox <ArrowUpRight />
                  </Link>
                </section>
              </div>
            </div>
          )}
          {teamHome && (
            <>
              <Cards
                ctx={ctx}
                tasks={range}
                send={send}
                view={(uid) => {
                  who(uid);
                  date(today);
                  go("/member-progress");
                }}
              />
              <section>
                <h2>Project deadlines</h2>
                {deadlines.map((p) => (
                  <p key={p.id}>
                    {p.title} · {p.deadline}
                  </p>
                ))}
              </section>
            </>
          )}
          {(teamHome || page === "Activity Logs") && (
            <section>
              <h2>Recorded activity</h2>
              {activity.slice(0, teamHome ? 5 : 100).map((a) => (
                <p key={a.id}>
                  {stamp(a.created, me)} ·{" "}
                  {name(users.find((u) => u.id === a.actor))} · {a.action} ·{" "}
                  {a.target}
                </p>
              ))}
            </section>
          )}
          {page === "Members" && <Members ctx={ctx} />}
          {(checklist || analytics) && (
            <div className="toolbar row">
              {admin && (
                <select
                  aria-label="Member"
                  value={owner}
                  onChange={(e) => who(e.target.value)}
                >
                  <option value="">All members</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {name(u)}
                    </option>
                  ))}
                </select>
              )}
              <select
                aria-label="Project"
                value={pid}
                onChange={(e) => setProject(e.target.value)}
              >
                <option value="">All projects</option>
                {ctx.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
              <select
                aria-label="Status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="">All statuses</option>
                {statuses.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
              <select
                aria-label="Priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
              >
                <option value="">All priorities</option>
                {priorities.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
              <label className="check">
                <input
                  type="checkbox"
                  checked={late}
                  onChange={(e) => setLate(e.target.checked)}
                />
                Overdue only
              </label>
            </div>
          )}
          {checklist && (
            <section>
              <h2>{pretty(day)}</h2>
              {s.planned > 600 && start === finish && (
                <p className="orange">
                  Over ten hours planned. Consider moving optional work.
                </p>
              )}
              {filtered.some((t, i) =>
                filtered
                  .slice(0, i)
                  .some(
                    (a) =>
                      a.day === t.day &&
                      a.owner === t.owner &&
                      a.end > t.start &&
                      ![a.status, t.status].some((v) =>
                        ["Postponed", "Cancelled"].includes(v),
                      ),
                  ),
              ) && <p className="orange">Overlapping schedule detected</p>}
              {timeline}
            </section>
          )}
          {page === "Member Progress" &&
            notes
              .filter(
                (r) =>
                  r.kind === "review" &&
                  r.day === day &&
                  (!owner || owner === r.owner),
              )
              .map((r) => (
                <section key={r.id}>
                  <h3>
                    Shared review · {name(users.find((u) => u.id === r.owner))}
                  </h3>
                  {Object.entries(r.details)
                    .filter(([, v]) => v)
                    .map(([k, v]) => (
                      <p key={k}>
                        {k} · {v}
                      </p>
                    ))}
                </section>
              ))}
          {(page === "My Day" || page === "Blockers") && (
            <>
              <h2>Blockers</h2>
              <Blockers ctx={ctx} blocks={problems} />
            </>
          )}
          {week && (
            <>
              <div className="row">
                <button onClick={() => show("template")}>
                  Schedule template
                </button>
                <button
                  onClick={() => {
                    if (confirm("Copy last week with fresh statuses?"))
                      void run("weekly-plans/copy?start=" + start);
                  }}
                >
                  Copy previous week
                </button>
              </div>
              <Week
                tasks={range}
                start={start}
                select={(d) => {
                  date(d);
                  go("/my-day");
                }}
              />
              <section>
                <h3>Weekly objectives and milestones</h3>
                {notes
                  .filter(
                    (r) =>
                      ["goal", "objective"].includes(r.kind) &&
                      r.day >= start &&
                      r.day <= finish,
                  )
                  .map((r) => (
                    <p key={r.id}>{r.title}</p>
                  ))}
                {visibleProjects.map((p) => (
                  <p key={p.id}>
                    {p.title} · {p.details.milestones} · {p.deadline}
                  </p>
                ))}
              </section>
              {timeline}
            </>
          )}
          {page === "My Projects" && (
            <div className="cards">
              {!visibleProjects.length && (
                <Empty>Create your first project to group tasks.</Empty>
              )}
              {visibleProjects.map((p) => {
                const list = items.filter((t) => t.project === p.id),
                  m = stats(list);
                return (
                  <section key={p.id}>
                    <small>
                      {p.status} · {p.deadline || "No deadline"}
                    </small>
                    <h2>{p.title}</h2>
                    <p>{p.details.description}</p>
                    <progress max="100" value={m.percent} />
                    <p>
                      {m.done} of {m.total} personal work tasks
                    </p>
                    <details>
                      <summary>Project details</summary>
                      {Object.entries(p.details).map(
                        ([k, v]) =>
                          v && (
                            <p key={k}>
                              {k} · {v}
                            </p>
                          ),
                      )}
                      {list.map((t) => (
                        <p key={t.id}>
                          {t.day} · {t.title} · {t.status}
                        </p>
                      ))}
                    </details>
                    {p.owner === me.id && (
                      <button
                        onClick={() => {
                          edit(p);
                          show("project");
                        }}
                      >
                        Edit project
                      </button>
                    )}
                  </section>
                );
              })}
            </div>
          )}
          {page === "Announcements" && (
            <button
              className="primary"
              onClick={() => send("", "announcement")}
            >
              Send announcement
            </button>
          )}
          {page === "Notifications" && (
            <Notifications items={inbox} ctx={ctx} />
          )}
          {page.endsWith("Settings") && <Settings ctx={ctx} />}
          {page === "Daily Reviews" && (
            <>
              <button className="primary" onClick={() => show("review")}>
                Review day
              </button>
              {notes
                .filter((r) => ["review", "revision"].includes(r.kind))
                .map((r) => (
                  <section key={r.id}>
                    <h3>
                      {r.day} · {r.kind} · {r.title}
                    </h3>
                    {Object.entries(r.details).map(
                      ([k, v]) =>
                        v && (
                          <p key={k}>
                            {k} · {v}
                          </p>
                        ),
                    )}
                    {r.kind === "review" && (
                      <button
                        onClick={() => {
                          date(r.day);
                          show("review");
                        }}
                      >
                        Edit review
                      </button>
                    )}
                  </section>
                ))}
            </>
          )}
          {page === "Import / Export" && (
            <div className="cards">
              <Importer ctx={ctx} records={notes} />
              <Exporter
                ctx={ctx}
                tasks={items}
                records={notes}
                blocks={problems}
              />
            </div>
          )}
          {["Learning Goals", "Shared Objectives"].includes(page) && (
            <Learning ctx={ctx} records={notes} />
          )}
          {analytics && (
            <Analytics
              projects={visibleProjects.filter(
                (p) => (!pid || p.id === pid) && (!owner || p.owner === owner),
              )}
              targets={admin ? undefined : me.targets}
              tasks={filtered}
              blocks={problems}
              records={notes.filter((r) => r.day >= start && r.day <= finish)}
            />
          )}
        </main>
      </div>
      {modal === "task" && <TaskForm ctx={ctx} close={close} />}
      {modal === "project" && (
        <ProjectForm ctx={ctx} close={close} item={project} />
      )}
      {modal === "send" && (
        <Compose ctx={ctx} close={close} recipient={recipient} kind={kind} />
      )}
      {modal === "block" && (
        <Report tasks={task ? [task] : range} task={task} close={close} />
      )}
      {modal === "review" && (
        <Review day={active} records={notes} tasks={range} close={close} />
      )}
      {modal === "template" && (
        <Modal
          title="Schedule template"
          close={close}
          save={(f) =>
            api("schedule-templates", "PUT", {
              days: details(f, ["0", "1", "2", "3", "4", "5", "6"]),
              start: f.has("apply") ? start : null,
              saturday: f.has("saturday"),
              shared: f.has("shared"),
            })
          }
        >
          <p>
            One block per line. Use start, end, category and title. Leave a day
            empty for rest. Applying affects only this week.
          </p>
          <Check
            id="apply"
            label={"Apply to week of " + start + " instead of saving defaults"}
          />
          <Check id="saturday" label="Include Saturday" />
          <Check id="shared" label="Share tasks with admins" />
          {[
            "Monday",
            "Tuesday",
            "Wednesday",
            "Thursday",
            "Friday",
            "Saturday",
            "Sunday",
          ].map((d, i) => (
            <Field
              key={d}
              label={d}
              id={String(i)}
              type="area"
              v={templates.data?.[i]}
            />
          ))}
        </Modal>
      )}
      {toast && (
        <div role="status" className="toast">
          {toast}
        </div>
      )}
    </div>
  );
}
