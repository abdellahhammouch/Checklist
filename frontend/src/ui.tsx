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
