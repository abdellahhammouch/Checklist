import { Suspense } from "react";
import { createRoot } from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { cache } from "./api";
import { Login } from "./Login";
import { Workspace } from "./Workspace";
import "@fontsource-variable/inter";
import "./style.css";
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={cache}>
    <Suspense fallback={<div className="skeleton">Opening workspace…</div>}>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="*" element={<Workspace />} />
        </Routes>
      </BrowserRouter>
    </Suspense>
  </QueryClientProvider>,
);
