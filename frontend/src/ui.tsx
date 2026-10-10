import { useEffect, useRef, useState, type ReactNode } from "react";
import { X, Inbox } from "lucide-react";
import { api, cache } from "./api";
import { clean } from "./model";
export function toast(message: string) {
  window.dispatchEvent(new CustomEvent("toast", { detail: message }));
}
export async function run(path: string, method = "POST", body?: unknown) {
  try {
    await api(path, method, body);
    await cache.invalidateQueries();
    toast("Changes saved");
    return true;
  } catch (e) {
    toast((e as Error).message);
    return false;
  }
}
export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="empty">
      <Inbox />
      {children}
    </div>
  );
}
export function Field({
  id,
  label,
  v = "",
  type = "text",
  options,
  required = false,
  children,
}: {
  id: string;
  label?: string;
  v?: string | number;
  type?: string;
  options?: string[];
  required?: boolean;
  children?: ReactNode;
}) {
  const props = { name: id, defaultValue: v ?? "", required };
  return (
    <label>
      {label || clean(id)}
      {options || children ? (
        <select {...props}>
          {children}
          {options?.map((s) => (
            <option key={s} value={s}>
              {clean(s)}
            </option>
          ))}
        </select>
      ) : type === "area" ? (
        <textarea {...props} />
      ) : (
        <input type={type} {...props} />
      )}
    </label>
  );
}
export function Check({
  id,
  label,
  on,
}: {
  id: string;
  label?: string;
  on?: boolean;
}) {
  return (
    <label className="check">
      <input type="checkbox" name={id} defaultChecked={on} />
      {label || clean(id)}
    </label>
  );
}
