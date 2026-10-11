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
