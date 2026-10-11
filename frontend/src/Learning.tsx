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
