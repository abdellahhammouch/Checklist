import { useState } from "react";
import {
  BarChart,
  Bar,
  Tooltip,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Legend,
} from "recharts";
import {
  type Item,
  type Project,
  lines,
  type Task,
  type Block,
  details,
  stats,
  value,
  clean,
} from "./model";
import { type Context, Metrics } from "./Planning";
import { api } from "./api";
import { Modal, Field, Empty, Check } from "./ui";
const skills =
  "Python|SQL|Git|Linux|Algorithms and data structures|APIs|Frontend development|Software testing|NumPy|Mathematics|Probability and statistics|Classical machine learning|Model evaluation|PyTorch|Deep learning|Transformers|Generative AI|RAG|AI agents|Data engineering|MLOps|Docker|CI/CD|Cloud deployment|Monitoring|Technical English".split(
    "|",
  );
const targets = {
  mathematics: 15,
  classical_ml: 15,
  deep_learning: 15,
  generative_ai: 20,
  software_engineering: 15,
  data_and_mlops: 15,
  research: 5,
  theory: 30,
  implementation: 40,
  experiments: 20,
  explanation: 10,
};
export function Learning({ ctx, records }: { ctx: Context; records: Item[] }) {
  const [mode, set] = useState(""),
    [item, edit] = useState<Item>();
  const close = () => {
    set("");
    edit(undefined);
  };
  const keys =
    mode === "skill"
      ? [
          "confidence",
          "evidence",
          "assessment",
          "implementation",
          "debugging",
          "retention",
        ]
      : ["success_criteria", "progress"];
  return (
    <>
      <div className="row">
        {(ctx.team ? ["objective"] : ["goal", "skill", "targets"]).map((k) => (
          <button className="primary" key={k} onClick={() => set(k)}>
            {k === "targets" ? "Adjust targets" : "New " + k}
          </button>
        ))}
      </div>
      {records
        .filter((r) =>
          (ctx.team ? ["objective"] : ["objective", "goal", "skill"]).includes(
            r.kind,
          ),
        )
        .map((r) => (
          <section key={r.id}>
            <small>
              {r.day} · {r.kind}
            </small>
            <h3>{r.title}</h3>
            {Object.entries(r.details)
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <p key={k}>
                  {clean(k)} · {v}
                </p>
              ))}
            {r.owner === ctx.me.id && (
              <button
                onClick={() => {
                  edit(r);
                  set(r.kind);
                }}
              >
                Edit
              </button>
            )}
          </section>
        ))}
      {mode === "targets" ? (
        <Modal
          title="Learning targets"
          close={close}
          save={(f) =>
            api(
              "targets",
              "PUT",
              Object.fromEntries([...f].map(([k, v]) => [k, Number(v)])),
            )
          }
        >
          <p>Optional percentages by subject, then by learning method.</p>
          {Object.entries(targets).map(([k, v]) => (
            <Field id={k} key={k} type="number" v={ctx.me.targets[k] ?? v} />
          ))}
        </Modal>
      ) : (
        mode && (
          <Modal
            title={clean(mode)}
            close={close}
            save={(f) =>
              api(
                "records" + (item ? "/" + item.id : ""),
                item ? "PUT" : "POST",
                {
                  kind: mode,
                  day: value(f, "day"),
                  title: value(f, "title"),
                  shared: f.has("shared"),
                  details: details(f, keys),
                },
              )
            }
          >
            <Field
              id="title"
              required
              options={mode === "skill" ? skills : undefined}
              v={item?.title}
            />
            <Field id="day" type="date" required v={item?.day || ctx.day} />
            {keys.map((k) => (
              <Field key={k} id={k} v={item?.details[k]} />
            ))}
            {mode === "goal" && (
              <Check
                id="shared"
                on={item?.shared}
                label="Share goal with admins"
              />
            )}
            {mode === "objective" && (
              <p>Everyone on the team can read this objective.</p>
            )}
          </Modal>
        )
      )}
    </>
  );
}
export function Analytics({
  projects,
  targets: personalTargets,
  tasks,
  blocks,
  records,
}: {
  tasks: Task[];
  blocks: Block[];
  records: Item[];
  projects: Project[];
  targets?: Record<string, number>;
}) {
  if (!tasks.length)
    return (
      <Empty>
        No scheduled tasks in this period. Choose another date range.
      </Empty>
    );
  const s = stats(tasks),
    work = tasks.filter(
      (t) => t.category !== "break" && t.status !== "Cancelled",
    );
  const days = [...new Set(work.map((t) => t.day))].map((day) => ({
    day: day.slice(5),
    ...stats(work.filter((t) => t.day === day)),
  }));
  const problems = blocks.filter((b) => tasks.some((t) => t.id === b.task));
  const measured = work.filter(
    (t) => t.status === "Completed" && t.seconds > 0,
  );
  const error = (list: Task[]) =>
    list.length
      ? Math.round(
          list.reduce(
            (sum, t) => sum + Math.abs(t.seconds / 60 - t.minutes),
            0,
          ) / list.length,
        ) + " min"
      : "—";
  const split = Math.floor(measured.length / 2);
  const goals: Record<string, number> = { ...targets, ...personalTargets };
  return (
    <>
      <Metrics tasks={tasks} />
      <section>
        <h2>Study minutes</h2>
        <p>
          {s.actual} recorded vs {s.planned} planned ·{" "}
          {days.filter((d) => d.actual || d.done).length} days with recorded
          progress
        </p>
        <p>
          {s.percent}% complete · {s.postponed} postponed. Average absolute
          difference between planned and recorded minutes for timed, completed
          work · {error(measured)}.
        </p>
        {split > 0 && (
          <p>
            Earlier half · {error(measured.slice(0, split))} vs later half ·{" "}
            {error(measured.slice(split))}
          </p>
        )}
        <ResponsiveContainer width="100%" height={270}>
          <BarChart data={days}>
            <XAxis stroke="var(--muted)" dataKey="day" />
            <YAxis stroke="var(--muted)" />
            <Tooltip
              contentStyle={{
                background: "var(--panel)",
                borderColor: "var(--line)",
              }}
            />
            <Legend />
            <Bar
              isAnimationActive={false}
              maxBarSize={90}
              dataKey="planned"
              fill="var(--planned)"
              radius={4}
            />
            <Bar
              isAnimationActive={false}
              maxBarSize={90}
              dataKey="actual"
              fill="var(--primary)"
              radius={4}
            />
          </BarChart>
        </ResponsiveContainer>
        <p>
          Completion = completed / scheduled work. Breaks and cancelled tasks
          are excluded. Actual time uses the timer with manual corrections.
          Completion does not prove mastery.
        </p>
      </section>
      <div className="cards">
        {(["category", "method"] as const).map((k) => {
          const key = (t: Task) =>
            k === "category"
              ? t.category
              : t.details.learning_method || "Unspecified";
          return (
            <section key={k}>
              <h3>By {k}</h3>
              {[...new Set(work.map(key))].map((c) => {
                const a = stats(work.filter((t) => key(t) === c));
                return (
                  <p key={c}>
                    {clean(c)} · {a.done}/{a.total} · {a.actual} min
                  </p>
                );
              })}
            </section>
          );
        })}
        <section>
          <h3>Project progress</h3>
          {!projects.some((p) => work.some((t) => t.project === p.id)) && (
            <p>No project tasks in this period.</p>
          )}
          {projects
            .filter((p) => work.some((t) => t.project === p.id))
            .map((p) => {
              const milestones = lines(p.details.milestones);
              return (
                <p key={p.id}>
                  {p.title} · {p.status} ·{" "}
                  {stats(work.filter((t) => t.project === p.id)).percent}% of
                  visible work complete{" "}
                  {milestones.length > 0 &&
                    " · " +
                      milestones.filter((m) => m.startsWith("[x]")).length +
                      "/" +
                      milestones.length +
                      " milestones"}
                </p>
              );
            })}
        </section>
        {personalTargets && (
          <section>
            <h3>Learning methods</h3>
            <p>Share of recorded minutes vs personal target</p>
            {["theory", "implementation", "experiments", "explanation"].map(
              (m) => (
                <p key={m}>
                  {clean(m)} ·{" "}
                  {s.actual
                    ? Math.round(
                        (work
                          .filter((t) => t.details.learning_method === m)
                          .reduce((a, t) => a + t.seconds, 0) /
                          60 /
                          s.actual) *
                          100,
                      ) + "%"
                    : "—"}{" "}
                  / {goals[m]}%
                </p>
              ),
            )}
          </section>
        )}
        <section>
          <h3>Difficulties and evidence</h3>
          {[...new Set(problems.map((b) => b.details.category))].map((c) => (
            <p key={c}>
              {c} · {problems.filter((b) => b.details.category === c).length}
            </p>
          ))}
          {records
            .filter((r) => ["skill", "goal", "objective"].includes(r.kind))
            .map((r) => (
              <p key={r.id}>
                {r.title} · {r.details.evidence || r.details.progress}
              </p>
            ))}
        </section>
      </div>
    </>
  );
}
