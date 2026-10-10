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
