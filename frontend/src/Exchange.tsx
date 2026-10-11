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
