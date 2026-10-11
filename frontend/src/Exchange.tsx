import { useState } from "react";
import { api, cache } from "./api";
import {
  type Task,
  type Item,
  type Block,
  stats,
  monday,
  shift,
  details,
  value,
} from "./model";
import { Field, Check, Modal, toast } from "./ui";
import type { Context } from "./Planning";
import { name } from "./model";
export const prompts = [
  "objectives_achieved",
  "concepts_learned",
  "not_understood",
  "difficulties",
  "lessons",
  "fatigue",
  "focus",
  "comments",
  "tomorrow",
  "adjustments",
];
export function Review({
  day,
  records,
  tasks,
  close,
}: {
  day: string;
  records: Item[];
  tasks: Task[];
  close: () => void;
}) {
  const review = records.find((r) => r.kind === "review" && r.day === day),
    s = stats(tasks);
  return (
    <Modal
      title={"Daily review · " + day}
      close={close}
      save={(f) =>
        api(
          "records" + (review ? "/" + review.id : ""),
          review ? "PUT" : "POST",
          {
            kind: "review",
            day,
            title: value(f, "state"),
            shared: f.has("shared"),
            details: details(f, prompts),
          },
        )
      }
    >
      <p>
        {s.done} / {s.total} complete · {s.blocked} blocked · {s.postponed}{" "}
        postponed · {s.actual} / {s.planned} min
      </p>
      {tasks.map((t) => (
        <small key={t.id}>
          {t.title} · {t.status} {t.reflection?.learned}
        </small>
      ))}
      {prompts.map((k) => (
        <Field
          key={k}
          id={k}
          v={review?.details[k]}
          options={
            ["fatigue", "focus"].includes(k)
              ? ["", "1", "2", "3", "4", "5"]
              : undefined
          }
        />
      ))}
      <p>
        Optional fatigue ranges from 1 (fresh) to 5 (exhausted). Focus ranges
        from low to high.
      </p>
      <Field id="state" options={["Draft", "Submitted"]} v={review?.title} />
      <Check
        id="shared"
        on={review?.shared}
        label="Share this entire review, including wellbeing, with admins"
      />
    </Modal>
  );
}
type Preview = {
  title: string;
  day: string;
  start: string;
  end: string;
  action: string;
  project: string;
};
export function Importer({ ctx, records }: { ctx: Context; records: Item[] }) {
  const [source, set] = useState(""),
    [preview, show] = useState<Preview[]>([]),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  return (
    <section>
      <h2>Import a plan</h2>
      <p>
        Paste JSON or upload a file up to 500 KiB.{" "}
        <a href="/daily.json" download>
          Download daily template
        </a>
      </p>
      <form
        onChange={() => {
          show([]);
          fail("");
        }}
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          wait(true);
          try {
            const plan = JSON.parse(source);
            const rows = await api<Preview[]>("imports", "POST", {
              plan,
              owner: value(f, "owner") || null,
              project: value(f, "project") || null,
              shared: f.has("shared"),
              mode: value(f, "mode"),
              confirm: !!preview.length,
            });
            if (preview.length) {
              show([]);
              set("");
              await cache.invalidateQueries();
              toast("Plan imported");
            } else show(rows);
          } catch (e) {
            fail((e as Error).message);
            show([]);
          } finally {
            wait(false);
          }
        }}
      >
        <label>
          JSON file
          <input
            type="file"
            accept=".json"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              if (file.size > 512000) {
                set("");
                toast("File too large");
                return;
              }
              set(await file.text());
              show([]);
            }}
          />
        </label>
        <label>
          Plan JSON
          <textarea
            required
            className="code"
            value={source}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        {ctx.me.admin && (
          <Field id="owner" label="Recipient" v={ctx.me.id}>
            {ctx.members
              .filter((m) => m.active)
              .map((u) => (
                <option key={u.id} value={u.id}>
                  {name(u)}
                </option>
              ))}
          </Field>
        )}
        <Field id="project">
          <option value="">No project</option>
          {ctx.projects.map((p) => (
            <option value={p.id} key={p.id}>
              {p.title}
            </option>
          ))}
        </Field>
        <Field id="mode" options={["merge", "skip", "replace"]} />
        <p>
          Merge skips duplicates. Skip also omits overlaps. Replace updates
          matching pending tasks. Assignments to other people are shared.
        </p>
        <Check id="shared" label="Share with administrators" />
        {preview.map((r, i) => (
          <p key={i}>
            {r.day} · {r.start.slice(0, 5)}–{r.end.slice(0, 5)} · {r.title} ·{" "}
            <b>{r.action}</b>
          </p>
        ))}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button
          disabled={
            busy ||
            preview.some((r) => ["protected", "conflict"].includes(r.action))
          }
          className="primary"
        >
          {preview.length ? "Confirm import" : "Preview plan"}
        </button>
      </form>
      <h3>Import history</h3>
      {records
        .filter((r) => r.kind === "import")
        .map((r) => (
          <p key={r.id}>
            {r.day} · {r.title} · {r.details.changes} changes
          </p>
        ))}
    </section>
  );
}
function csvCell(v: unknown) {
  const s = String(v ?? "");
  return (
    '"' + (/^[\s]*[=+@-]/.test(s) ? "'" : "") + s.replaceAll('"', '""') + '"'
  );
}
export function report(
  tasks: Task[],
  records: Item[],
  blocks: Block[],
  format: string,
  sections: string[],
  heading: string,
) {
  const include = (k: string) => sections.includes(k);
  const summary = stats(tasks);
  const rows = tasks.map((t) => ({
    date: t.day,
    title: t.title,
    start: t.start,
    end: t.end,
    zone: t.zone,
    status: t.status,
    planned: t.minutes,
    actual: Math.round(t.seconds / 60),
    deliverable: t.details.expected_result,
    ...(include("private learning notes and scores") ? t.reflection : {}),
  }));
  const columns = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  if (format === "csv")
    return rows.length
      ? [
          columns,
          ...rows.map((r) =>
            columns.map((k) => (r as Record<string, unknown>)[k]),
          ),
        ]
          .map((row) => row.map(csvCell).join(","))
          .join("\r\n")
      : "";
  const result = {
    heading,
    summary,
    ...(include("tasks") ? { tasks: rows } : {}),
    ...(include("blockers")
      ? {
          blockers: blocks.map((b) => ({
            title: b.title,
            status: b.status,
            attempts: b.details.attempts,
          })),
        }
      : {}),
    ...(include("private reviews")
      ? { reviews: records.map((r) => ({ day: r.day, ...r.details })) }
      : {}),
  };
  if (format === "json") return JSON.stringify(result, null, 2);
  const md = format === "md";
  return (
    (md ? "# " : "") +
    heading +
    "\n" +
    Object.entries(result)
      .slice(1)
      .map(
        ([k, v]) =>
          (md ? "\n## " : "\n") +
          k +
          "\n" +
          (Array.isArray(v) ? v : [v])
            .map((x) =>
              Object.entries(x)
                .filter(([, a]) => a !== "" && a != null)
                .map(([key, a]) => key + " = " + a)
                .join(" · "),
            )
            .join("\n"),
      )
      .join("\n")
  );
}
