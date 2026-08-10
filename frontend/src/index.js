import React from "react";
import ReactDOM from "react-dom/client";
import "./styles/global.css";
import App from "./App";

// ── Safe ResizeObserver wrapper to prevent layout loop conflicts ──
if (typeof window !== "undefined" && window.ResizeObserver) {
  const NativeResizeObserver = window.ResizeObserver;
  window.ResizeObserver = class SafeResizeObserver extends NativeResizeObserver {
    constructor(callback) {
      super((entries, observer) => {
        window.requestAnimationFrame(() => {
          try {
            callback(entries, observer);
          } catch (err) {
            const msg = err?.message || "";
            if (
              !msg.includes("ResizeObserver loop") &&
              !msg.includes("undelivered notifications")
            ) {
              console.error(err);
            }
          }
        });
      });
    }
  };
}

const isResizeObserverError = (err) => {
  if (!err) return false;
  const msg =
    typeof err === "string"
      ? err
      : err.message || err.reason?.message || err.error?.message || "";
  return (
    msg.includes("ResizeObserver loop") ||
    msg.includes("ResizeObserver loop completed with undelivered notifications") ||
    msg.includes("ResizeObserver loop limit exceeded")
  );
};

// Intercept in capture phase before React Dev Overlay / Webpack error overlay
window.addEventListener(
  "error",
  (e) => {
    if (isResizeObserverError(e)) {
      e.stopImmediatePropagation();
      e.stopPropagation();
      e.preventDefault();
    }
  },
  true
);

window.addEventListener(
  "unhandledrejection",
  (e) => {
    if (isResizeObserverError(e)) {
      e.stopImmediatePropagation();
      e.stopPropagation();
      e.preventDefault();
    }
  },
  true
);

const origOnError = window.onerror;
window.onerror = function (message, source, lineno, colno, error) {
  if (isResizeObserverError(message) || isResizeObserverError(error)) {
    return true;
  }
  if (origOnError) {
    return origOnError.apply(this, arguments);
  }
};

const originalConsoleError = console.error;
console.error = (...args) => {
  if (args.some((arg) => isResizeObserverError(arg))) {
    return;
  }
  originalConsoleError.apply(console, args);
};

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
