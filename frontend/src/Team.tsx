import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { type Context } from "./Planning";
import { Field, Check, Modal, run, Empty } from "./ui";
import { api } from "./api";
import {
  type Prefs,
  type Task,
  type User,
  type Block,
  type Notice,
  stats,
  name,
  value,
  details,
} from "./model";
export function Avatar({ u }: { u: User }) {
  return (
    <i className="avatar">
      {u.first[0]}
      {u.last?.[0]}
    </i>
  );
}
export const stamp = (s: string, me: User) =>
  new Date(s).toLocaleString("en-GB", {
    timeZone: me.zone,
    dateStyle: "medium",
    timeStyle: "short",
  });
export function Members({ ctx }: { ctx: Context }) {
  const [link, set] = useState(""),
    [open, show] = useState(false);
  return (
    <>
      <button className="primary" onClick={() => show(true)}>
        Invite collaborator
      </button>
      {open && (
        <Modal
          title="Invite collaborator"
          close={() => show(false)}
          submit="Create invitation"
          save={async (f) => {
            const { token } = await api<{ token: string }>(
              "members/invite",
              "POST",
              { email: value(f, "email") },
            );
            set(location.origin + "/login#invite=" + token);
          }}
        >
          <Field id="email" type="email" required />
        </Modal>
      )}
      {link && (
        <section>
          <label>
            Private invitation link · expires in 48 hours
            <input readOnly value={link} onFocus={(e) => e.target.select()} />
          </label>
          <button onClick={() => set("")}>Dismiss</button>
        </section>
      )}
      {ctx.members.map((u) => (
        <section key={u.id} className="between">
          <div className="row">
            <Avatar u={u} />
            <div>
              <h3>{name(u)}</h3>
              <p>
                {u.email} · {u.admin ? "Administrator" : "Collaborator"} ·{" "}
                {u.active ? "Active" : "Inactive"}
              </p>
            </div>
          </div>
          <div className="row">
            {["admin", "active"].map((k) => (
              <button
                key={k}
                onClick={() => {
                  if (confirm("Change membership and revoke sessions?"))
                    void run("members/" + u.id, "PUT", {
                      admin: u.admin,
                      active: u.active,
                      [k]: !u[k as "active" | "admin"],
                    });
                }}
              >
                {k === "admin"
                  ? u.admin
                    ? "Demote"
                    : "Promote"
                  : u.active
                    ? "Deactivate"
                    : "Activate"}
              </button>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
export function Compose({
  ctx,
  recipient,
  close,
  kind,
}: {
  ctx: Context;
  recipient: string;
  close: () => void;
  kind: string;
}) {
  return (
    <Modal
      title="Send a message"
      close={close}
      submit="Send"
      save={(f) =>
        api("notifications", "POST", {
          ...details(f, ["title", "message", "kind", "target"]),
          recipient: value(f, "recipient") || null,
        })
      }
    >
      <Field id="recipient" v={recipient}>
        <option value="">All active members</option>
        {ctx.members
          .filter((m) => m.active)
          .map((m) => (
            <option key={m.id} value={m.id}>
              {name(m)}
            </option>
          ))}
      </Field>
      <Field
        id="kind"
        v={kind}
        options={[
          "announcement",
          "reminder",
          "update",
          "help",
          "encouragement",
          "proposal",
        ]}
      />
      <Field id="title" required />
      <Field id="message" type="area" required />
      <Field id="target" label="Related project or task (optional)" />
    </Modal>
  );
}
export function Notifications({
  items,
  ctx,
}: {
  items: Notice[];
  ctx: Context;
}) {
  return (
    <>
      <button onClick={() => run("notifications/all", "PATCH")}>
        Mark all read
      </button>
      {!items.length && <Empty>Your inbox is clear.</Empty>}
      {items.map((n) => (
        <section key={n.id}>
          <div className="between">
            <h3>{n.title}</h3>
            <small>{n.read ? "Read" : "Unread"}</small>
          </div>
          <p>{n.message}</p>
          <small>
            {name(ctx.members.find((u) => u.id === n.sender))} · {n.kind} ·{" "}
            {stamp(n.created, ctx.me)} {n.target}
          </small>
          <div className="row">
            {!n.read && (
              <button onClick={() => run("notifications/" + n.id, "PATCH")}>
                Mark read
              </button>
            )}
            <button
              onClick={() =>
                run("notifications/" + n.id + "?archive=true", "PATCH")
              }
            >
              Archive
            </button>
          </div>
        </section>
      ))}
    </>
  );
}
export function Report({
  tasks,
  task,
  close,
}: {
  tasks: Task[];
  task?: Task;
  close: () => void;
}) {
  return (
    <Modal
      title="Report blocker"
      close={close}
      submit="Report blocker"
      save={(f) =>
        api("blockers", "POST", {
          task: value(f, "task"),
          title: value(f, "title"),
          shared: f.has("shared"),
          details: details(f, [
            "description",
            "severity",
            "category",
            "attempts",
            "code",
            "resource",
          ]),
        })
      }
    >
      <Field id="task" required v={task?.id}>
        {tasks.map((t) => (
          <option key={t.id} value={t.id}>
            {t.day} · {t.title}
          </option>
        ))}
      </Field>
      <Field id="title" required />
      <Field id="description" type="area" required />
      <Field
        id="category"
        options={[
          "Technical error",
          "Missing knowledge",
          "Unclear requirements",
          "Dependency issue",
          "Environment problem",
          "Time estimation problem",
          "Collaboration issue",
          "Other",
        ]}
      />
      <Field id="severity" options={["Low", "Medium", "High", "Critical"]} />
      <Field id="attempts" type="area" />
      <Field id="code" type="area" />
      <Field id="resource" type="url" />
      <Check
        id="shared"
        label="Request assistance and share this report with administrators"
      />
    </Modal>
  );
}
export function Blockers({ blocks, ctx }: { blocks: Block[]; ctx: Context }) {
  const [selected, set] = useState<Block>(),
    [open, filter] = useState(false);
  return (
    <>
      <label className="check">
        <input type="checkbox" checked={open} onChange={() => filter(!open)} />
        Unresolved only
      </label>
      {!blocks.length && <Empty>No blockers reported.</Empty>}
      {blocks
        .filter((b) => !open || ["Open", "Investigating"].includes(b.status))
        .map((b) => (
          <section key={b.id}>
            <div className="between">
              <h3>{b.title}</h3>
              <small>{b.status}</small>
            </div>
            <small>
              {name(ctx.members.find((m) => m.id === b.owner))} ·{" "}
              {stamp(b.created, ctx.me)} · {b.shared ? "Shared" : "Private"}
            </small>
            {Object.entries(b.details)
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <p key={k}>
                  {k} · {v}
                </p>
              ))}
            {b.replies.map((r, i) => (
              <p key={i}>
                {name(ctx.members.find((m) => m.id === r.owner))} ·{" "}
                {stamp(r.created, ctx.me)} · {r.message}
              </p>
            ))}
            <button onClick={() => set(b)}>Respond</button>
          </section>
        ))}
      {selected && (
        <Modal
          title="Respond to blocker"
          close={() => set(undefined)}
          save={(f) =>
            api(
              "blockers/" + selected.id,
              "POST",
              details(f, ["message", "status"]),
            )
          }
        >
          <Field
            id="status"
            v={selected.status}
            options={["Open", "Investigating", "Resolved", "Dismissed"]}
          />
          <Field id="message" required type="area" />
        </Modal>
      )}
    </>
  );
}
export function Cards({
  ctx,
  tasks,
  send,
  view,
}: {
  ctx: Context;
  tasks: Task[];
  send: (id: string, kind: string) => void;
  view: (id: string) => void;
}) {
  return (
    <div className="cards">
      {ctx.members
        .filter((u) => u.active)
        .map((u) => {
          const list = tasks.filter((t) => t.owner === u.id),
            s = stats(list),
            current = list.find((t) => t.status === "In progress"),
            next = list.find((t) => t.status === "Pending" && !t.overdue),
            latest = list
              .map((t) => t.updated)
              .sort()
              .at(-1);
          return (
            <section key={u.id}>
              <div className="row">
                <Avatar u={u} />
                <div>
                  <h3>{name(u)}</h3>
                  <small>{u.admin ? "Administrator" : "Collaborator"}</small>
                </div>
              </div>
              <h3>
                {!s.total
                  ? "No update available"
                  : s.blocked
                    ? "Blocked"
                    : !s.remaining
                      ? "Day completed"
                      : s.overdue
                        ? "Behind schedule"
                        : "On track"}
              </h3>
              <progress value={s.percent} max="100" />
              <p>
                {s.done}/{s.total} · {s.percent}% · {s.overdue} overdue ·{" "}
                {s.blocked} blocked
              </p>
              <p>
                Current · {current?.title || "—"}{" "}
                {
                  ctx.projects.find((p) => p.id === (current || next)?.project)
                    ?.title
                }
              </p>
              <p>Next · {next?.title || "—"}</p>
              <small>
                Last shared task update · {latest ? stamp(latest, ctx.me) : "—"}
              </small>
              <div className="row">
                <button onClick={() => view(u.id)}>Checklist</button>
                <button onClick={() => send(u.id, "reminder")}>Remind</button>
                <button onClick={() => send(u.id, "update")}>
                  Request update
                </button>
              </div>
            </section>
          );
        })}
    </div>
  );
}
export function Settings({ ctx }: { ctx: Context }) {
  const { me, team } = ctx;
  const defaults = useQuery({
    queryKey: ["admin"],
    queryFn: () => api<Prefs>("admin"),
    enabled: team,
  });
  const prefs = team ? defaults.data : me.preferences;
  if (!prefs) return <p>Loading preferences…</p>;
  return (
    <div className="cards">
      <section>
        <h2>{team ? "Defaults for new members" : "Profile"}</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget),
              preferences = {
                ...details(f, ["quiet_start", "quiet_end"]),
                delay: Number(value(f, "delay")),
                disabled: f.getAll("disabled"),
                escalation: f.has("escalation"),
              };
            void run(
              team ? "admin" : "users/me",
              "PUT",
              team
                ? preferences
                : {
                    ...details(f, [
                      "first",
                      "last",
                      "email",
                      "zone",
                      "language",
                    ]),
                    preferences,
                  },
            );
          }}
        >
          {!team && (
            <>
              <p>
                {me.admin ? "Administrator" : "Collaborator"} · Active since{" "}
                {stamp(me.created, me)}
              </p>
              <Field id="first" required v={me.first} />
              <Field id="last" v={me.last} />
              <Field id="email" required type="email" v={me.email} />
              <Field id="zone" required label="Timezone" v={me.zone} />
              <Field
                id="language"
                label="Preferred language · interface currently English"
                options={["en", "fr"]}
                v={me.language}
              />
            </>
          )}
          <h3>Automatic reminders</h3>
          <div className="pair">
            <Field
              id="quiet_start"
              type="time"
              v={prefs.quiet_start || "22:00"}
            />
            <Field id="quiet_end" type="time" v={prefs.quiet_end || "08:00"} />
          </div>
          <Field
            id="delay"
            type="number"
            label="Grace period in minutes"
            v={prefs.delay || 15}
          />
          <Check
            id="escalation"
            on={prefs.escalation}
            label={
              team
                ? "Allow escalation of overdue shared tasks"
                : "Allow administrators to receive overdue reminders"
            }
          />
          <p>Mute selected notifications</p>
          <div className="row">
            {[
              "before",
              "start",
              "end",
              "late",
              "deadline",
              "review",
              "schedule",
              "blocker",
              "reminder",
            ].map((k) => (
              <label className="check" key={k}>
                <input
                  type="checkbox"
                  name="disabled"
                  value={k}
                  defaultChecked={prefs.disabled?.includes(k)}
                />
                {k}
              </label>
            ))}
          </div>
          <button className="primary">Save settings</button>
        </form>
      </section>
      {!team && (
        <section>
          <h2>Change password</h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await run(
                  "auth/password",
                  "POST",
                  details(new FormData(e.currentTarget), ["old", "password"]),
                )
              )
                location.replace("/login");
            }}
          >
            <Field id="old" type="password" label="Current password" required />
            <Field
              id="password"
              type="password"
              label="New password · 12+ characters"
              required
            />
            <button>Change password</button>
          </form>
        </section>
      )}
    </div>
  );
}
