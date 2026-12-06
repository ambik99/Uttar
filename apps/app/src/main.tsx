import { StrictMode } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import "./styles/index.css";

const root = document.getElementById("root");
if (!root) throw new Error("The page has no #root element.");

// Rendered at once, before DOMContentLoaded, so the shared scripts that look
// for their buttons then (theme.js, get-app.js) find them (as in Prashna).
flushSync(() => {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});

// The offline copy (src/sw.ts, built as sw.js), which looks after /uttar/app/.
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
  });
}
