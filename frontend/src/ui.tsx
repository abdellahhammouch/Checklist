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
export function Modal({
  title,
  close,
  save,
  submit = "Save",
  children,
}: {
  title: string;
  close: () => void;
  save?: (f: FormData) => Promise<unknown>;
  submit?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [busy, set] = useState(false),
    [error, fail] = useState("");
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} onCancel={close}>
      <div className="between">
        <h2>{title}</h2>
        <button aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!save || busy) return;
          set(true);
          try {
            await save(new FormData(e.currentTarget));
            await cache.invalidateQueries();
            close();
            toast("Saved");
          } catch (e) {
            fail((e as Error).message);
          } finally {
            set(false);
          }
        }}
      >
        {children}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {save && (
          <button disabled={busy} className="primary">
            {submit}
          </button>
        )}
      </form>
    </dialog>
  );
}
