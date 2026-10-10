import { useState, useEffect } from "react";
import {
  Play,
  Pause,
  Square,
  Ellipsis,
  Flag,
  Clock3,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";
import { api } from "./api";
import {
  categories,
  priorities,
  type Task,
  type Project,
  type User,
  value,
  details,
  lines,
  name,
  pretty,
  stats,
  duration,
  shift,
} from "./model";
import { Field, Check, Modal, run, Empty } from "./ui";
export interface Context {
  me: User;
  members: User[];
  projects: Project[];
  day: string;
  team: boolean;
  owner: string;
}
const projectKeys = [
  "description",
  "original_brief",
  "requirements",
  "objectives",
  "technologies",
  "repository_url",
  "deployment_url",
  "milestones",
  "resources",
  "final_review",
];
export function ProjectForm({
  ctx,
  item,
  close,
}: {
  ctx: Context;
  item?: Project;
  close: () => void;
}) {
  return (
    <Modal
      title={item ? "Edit project" : "New project"}
      close={close}
      save={(f) =>
        api(item ? "projects/" + item.id : "projects", item ? "PUT" : "POST", {
          title: value(f, "title"),
          start: value(f, "start") || null,
          deadline: value(f, "deadline") || null,
          status: value(f, "status"),
          details: details(f, projectKeys),
          shared: f.has("shared"),
          collaborators: f.getAll("collaborator"),
        })
      }
    >
      <Field id="title" required v={item?.title} />
      <div className="pair">
        <Field id="start" type="date" v={item?.start || ctx.day} />
        <Field id="deadline" type="date" v={item?.deadline} />
      </div>
      <Field
        id="status"
        options={[
          "Planned",
          "In progress",
          "Testing",
          "Ready for delivery",
          "Delivered",
          "Archived",
        ]}
        v={item?.status}
      />
      <Check
        id="shared"
        label="Share project details with administrators"
        on={item?.shared}
      />
      {ctx.members
        .filter((u) => u.id !== ctx.me.id)
        .map((u) => (
          <label className="check" key={u.id}>
            <input
              type="checkbox"
              name="collaborator"
              value={u.id}
              defaultChecked={item?.collaborators.includes(u.id)}
            />
            Invite {name(u)} to project
          </label>
        ))}
      {projectKeys.map((k) => (
        <Field
          key={k}
          id={k}
          label={
            k === "milestones"
              ? "Milestones · one per line, prefix completed items with [x]"
              : undefined
          }
          v={item?.details[k]}
          type={k.endsWith("url") ? "url" : "area"}
        />
      ))}
    </Modal>
  );
}
export function TaskForm({
  ctx,
  item,
  copy,
  close,
}: {
  ctx: Context;
  item?: Task;
  copy?: boolean;
  close: () => void;
}) {
  const d = item?.details,
    edit = item && !copy;
  return (
    <Modal
      title={edit ? "Edit task" : copy ? "Duplicate task" : "New task"}
      close={close}
      submit={edit ? "Save changes" : "Create task"}
      save={(f) => {
        const path = edit ? "tasks/" + item.id : "tasks";
        return api(
          path + (f.has("overlap") ? "?allow_overlap=true" : ""),
          edit ? "PUT" : "POST",
          {
            ...details(f, [
              "title",
              "day",
              "start",
              "end",
              "category",
              "priority",
            ]),
            owner: value(f, "owner") || ctx.me.id,
            shared: f.has("shared"),
            project: value(f, "project") || null,
            details: {
              ...details(f, [
                "description",
                "expected_result",
                "resources",
                "learning_method",
              ]),
              estimated_minutes: Number(value(f, "minutes")) || null,
              skills: lines(value(f, "skills")),
              completion_criteria: lines(value(f, "criteria")),
              subtasks: lines(value(f, "subtasks")),
              done: copy ? [] : f.getAll("done"),
            },
          },
        );
      }}
    >
      <Field id="title" required v={item?.title} />
      {ctx.me.admin && !edit && (
        <Field
          id="owner"
          label="Assign to · assignments are shared"
          v={ctx.owner || ctx.me.id}
        >
          {ctx.members
            .filter((m) => m.active)
            .map((m) => (
              <option value={m.id} key={m.id}>
                {name(m)}
              </option>
            ))}
        </Field>
      )}
      <Field id="day" type="date" required v={item?.day || ctx.day} />
      <div className="pair">
        <Field id="start" required type="time" v={item?.start || "09:00"} />
        <Field id="end" required type="time" v={item?.end || "10:30"} />
      </div>
      <Field id="project" v={item?.project}>
        <option value="">No project</option>
        {ctx.projects.map((p) => (
          <option value={p.id} key={p.id}>
            {p.title}
          </option>
        ))}
      </Field>
      <div className="pair">
        <Field id="category" v={item?.category} options={categories} />
        <Field
          id="priority"
          options={priorities}
          v={item?.priority || "medium"}
        />
      </div>
      <Check
        id="shared"
        on={item?.shared ?? ctx.team}
        label="Share task details and progress with admins"
      />
      <Check id="overlap" label="Allow overlapping times" />
      <details open={!!item}>
        <summary>Deliverables and subtasks</summary>
        <Field id="description" type="area" v={d?.description} />
        <Field
          id="minutes"
          type="number"
          label="Estimated minutes (optional)"
          v={item?.minutes}
        />
        <Field id="expected_result" v={d?.expected_result} />
        <Field
          id="learning_method"
          options={[
            "",
            "theory",
            "implementation",
            "experiments",
            "explanation",
          ]}
          v={d?.learning_method}
        />
        <p>Enter one item per line.</p>
        <Field
          id="criteria"
          type="area"
          v={d?.completion_criteria.join("\n")}
        />
        <Field id="skills" type="area" v={d?.skills.join("\n")} />
        <Field id="subtasks" type="area" v={d?.subtasks.join("\n")} />
        {!copy &&
          d?.subtasks.map((s, i) => (
            <label className="check" key={i}>
              <input
                type="checkbox"
                name="done"
                value={s}
                defaultChecked={d.done.includes(s)}
              />
              {s}
            </label>
          ))}
        <Field id="resources" v={d?.resources} />
      </details>
    </Modal>
  );
}
const notes = [
  "notes",
  "learned",
  "explain",
  "independent",
  "assistance",
  "questions",
  "difficulties",
];
function Timer({ task }: { task: Task }) {
  const [delta, set] = useState(0);
  useEffect(() => {
    set(0);
    if (task.running) {
      const start = Date.now();
      const id = setInterval(
        () => set(Math.floor((Date.now() - start) / 1000)),
        1000,
      );
      return () => clearInterval(id);
    }
  }, [task.seconds, task.running]);
  return (
    <span>
      <Clock3 size={14} />{" "}
      {[
        Math.floor((task.seconds + delta) / 3600),
        Math.floor((task.seconds + delta) / 60) % 60,
        (task.seconds + delta) % 60,
      ]
        .map((x) => String(x).padStart(2, "0"))
        .join(":")}{" "}
      / {duration(task.minutes)}
    </span>
  );
}
export function Timeline({
  tasks,
  ctx,
  dates = false,
  report,
}: {
  tasks: Task[];
  ctx: Context;
  dates?: boolean;
  report: (t: Task) => void;
}) {
  const [modal, show] = useState<{ mode: string; t: Task }>();
  const close = () => show(undefined),
    t = modal?.t;
  return (
    <>
      {!tasks.length && <Empty>No tasks scheduled here yet.</Empty>}
      {tasks.map((task) => {
        const update = (body: object) => run("tasks/" + task.id, "PATCH", body);
        const done = task.status === "Completed",
          own = task.owner === ctx.me.id;
        return (
          <div className="slot" key={task.id}>
            <div className="time">
              {dates && <small>{pretty(task.day)}</small>}
              {task.start.slice(0, 5)}
              <small>{task.end.slice(0, 5)}</small>
            </div>
            <article className={task.running ? "running" : ""}>
              <div className="between">
                <div className="row">
                  <input
                    disabled={!own}
                    aria-label={"Complete " + task.title}
                    type="checkbox"
                    checked={done}
                    onChange={() =>
                      update({ status: done ? "Pending" : "Completed" })
                    }
                  />
                  <button
                    className="taskTitle"
                    onClick={() => show({ mode: "view", t: task })}
                  >
                    {task.title}
                  </button>
                </div>
                <div className="row">
                  {task.overdue && <small className="orange">Overdue</small>}
                  <small className={"badge " + task.status.split(" ")[0]}>
                    {task.status}
                  </small>
                  {own && (
                    <button
                      aria-label={"Actions for " + task.title}
                      onClick={() => show({ mode: "actions", t: task })}
                    >
                      <Ellipsis />
                    </button>
                  )}
                </div>
              </div>
              <div className="row meta">
                {ctx.team && (
                  <b>
                    {name(ctx.members.find((m) => m.id === task.owner))} ·{" "}
                    {task.zone}
                  </b>
                )}
                {ctx.projects.find((p) => p.id === task.project)?.title}{" "}
                <span>{task.category.replaceAll("_", " ")}</span>
                <Timer task={task} />
                <span>
                  <Flag size={13} />
                  {task.priority}
                </span>
                {own && !done && task.status !== "Cancelled" && (
                  <>
                    <button
                      onClick={() =>
                        update({ timer: task.running ? "pause" : "start" })
                      }
                    >
                      {task.running ? <Pause /> : <Play />}
                      {task.running
                        ? "Pause"
                        : task.seconds
                          ? "Resume"
                          : "Start"}
                    </button>
                    {task.running && (
                      <button
                        onClick={() =>
                          update({ timer: "stop", status: "Pending" })
                        }
                      >
                        <Square />
                        Stop
                      </button>
                    )}
                  </>
                )}
              </div>
            </article>
          </div>
        );
      })}
      {t && modal?.mode === "view" && (
        <Modal title={t.title} close={close}>
          <p>
            {t.day} · {t.zone} · {t.shared ? "Shared" : "Private"}
          </p>
          <p>{t.details.description}</p>
          <small>
            Assigned to {name(ctx.members.find((m) => m.id === t.owner))} ·
            Created by {name(ctx.members.find((m) => m.id === t.creator))}
          </small>
          <small>
            Created{" "}
            {new Date(t.created).toLocaleString("en-GB", {
              timeZone: ctx.me.zone,
            })}{" "}
            · Updated{" "}
            {new Date(t.updated).toLocaleString("en-GB", {
              timeZone: ctx.me.zone,
            })}
          </small>
          <small>Task ID · {t.id}</small>
          <b>{t.details.expected_result}</b>
          {[...t.details.completion_criteria, ...t.details.subtasks].map(
            (x, i) => (
              <p key={i}>
                {t.details.done.includes(x) ? "✓ " : "• "}
                {x}
              </p>
            ),
          )}
          <p>{t.details.skills.join(", ")}</p>
          <p>{t.details.resources}</p>
        </Modal>
      )}
      {t && modal?.mode === "actions" && (
        <Modal title={t.title} close={close}>
          <div className="actions">
            {[
              "In progress",
              "Completed",
              "Pending",
              "Blocked",
              "Postponed",
              "Cancelled",
            ].map((s) => (
              <button
                key={s}
                onClick={() => {
                  void run("tasks/" + t.id, "PATCH", { status: s });
                  close();
                }}
              >
                {s === "Pending" ? "Reopen" : s}
              </button>
            ))}
            {["Edit", "Duplicate", "Private notes"].map((mode) => (
              <button key={mode} onClick={() => show({ mode, t })}>
                {mode}
              </button>
            ))}
            <button
              onClick={() => {
                close();
                report(t);
              }}
            >
              Report blocker
            </button>
            <button
              className="error"
              onClick={() => {
                if (
                  confirm("Delete task, time entries and associated blockers?")
                ) {
                  void run("tasks/" + t.id, "DELETE");
                  close();
                }
              }}
            >
              Delete
            </button>
          </div>
        </Modal>
      )}
      {t && ["Edit", "Duplicate"].includes(modal!.mode) && (
        <TaskForm
          ctx={ctx}
          item={t}
          copy={modal?.mode === "Duplicate"}
          close={close}
        />
      )}
      {t && modal?.mode === "Private notes" && (
        <Modal
          title="Private notes"
          close={close}
          save={(f) =>
            api("tasks/" + t.id, "PATCH", {
              reflection: {
                ...details(f, notes),
                understanding: Number(value(f, "understanding")) || null,
              },
              actual_minutes: value(f, "actual")
                ? Number(value(f, "actual"))
                : null,
              status: f.has("complete") ? "Completed" : null,
            })
          }
        >
          <Field id="actual" type="number" label="Correct actual minutes" />
          <Field
            id="understanding"
            label="Understanding (1–5)"
            type="number"
            v={t.reflection?.understanding}
          />
          {notes.map((k) => (
            <Field id={k} key={k} v={t.reflection?.[k]} />
          ))}
          <Check id="complete" label="Also mark complete" />
        </Modal>
      )}
    </>
  );
}
export function Metrics({ tasks }: { tasks: Task[] }) {
  const s = stats(tasks);
  return (
    <div className="metrics">
      {(
        [
          ["Completed", s.done + " / " + s.total, CheckCircle2],
          ["Remaining", s.remaining, ArrowRight],
          ["Blocked", s.blocked, Flag],
          ["Overdue", s.overdue, Clock3],
        ] as const
      ).map(([title, n, Icon]) => (
        <section key={String(title)}>
          <span>
            <Icon /> {String(title)}
          </span>
          <strong>{String(n)}</strong>
        </section>
      ))}
    </div>
  );
}
export function Week({
  start,
  tasks,
  select,
}: {
  start: string;
  tasks: Task[];
  select: (d: string) => void;
}) {
  return (
    <div className="week">
      {Array.from({ length: 7 }, (_, i) => {
        const d = shift(start, i),
          list = tasks.filter((t) => t.day === d),
          s = stats(list);
        return (
          <section key={d}>
            <button onClick={() => select(d)}>{pretty(d)}</button>
            <small>
              {duration(s.planned)} · {s.done}/{s.total}
            </small>
            {list.map((t) => (
              <p key={t.id}>
                {t.start.slice(0, 5)} {t.title}
              </p>
            ))}
          </section>
        );
      })}
    </div>
  );
}
