// ============================================================
// Terminal.jsx — Interactive terminal component
//
// PROPS
// ────────────────────────────────────────────────────────────
//   entries     {Array}    - Output history:
//                            [{ id, type: "stdout"|"stderr"|"stdin"|"system", text }]
//   isRunning   {boolean}  - Whether a process is currently running.
//   onInput     {Function} - Called with (inputString + "\n") when user presses Enter.
//   onStop      {Function} - Called when user clicks Stop.
//   language    {string}   - Current language (for display only).
//
// BEHAVIOUR
// ────────────────────────────────────────────────────────────
//   • Auto-scrolls to bottom when new entries arrive.
//   • Auto-focuses the input field when isRunning becomes true.
//   • Enter key sends the current line + "\n" to the backend.
//   • Input is disabled when the process is not running.
//   • stdout entries display as-is (white).
//   • stderr entries display in red.
//   • stdin entries display with a "❯" prefix in green (local echo).
//   • system entries display in muted gray (start/exit messages).
// ============================================================

import React, { useState, useEffect, useRef, useCallback } from "react";
import "./Terminal.css";

export default function Terminal({ entries = [], isRunning = false, onInput, onStop, language }) {
  const [inputValue, setInputValue] = useState("");
  const outputRef = useRef(null);
  const inputRef  = useRef(null);

  // ── Auto-scroll on new entries ───────────────────────────
  useEffect(() => {
    const el = outputRef.current;
    if (!el) return;
    // Only auto-scroll if already near the bottom (±100px tolerance)
    // so the user can scroll up to read without being yanked back down.
    const isNearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 100;
    if (isNearBottom || entries[entries.length - 1]?.type === "system") {
      el.scrollTop = el.scrollHeight;
    }
  }, [entries]);

  // ── Auto-focus input when process starts ─────────────────
  useEffect(() => {
    if (isRunning && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isRunning]);

  // ── Handle Enter key → send input ────────────────────────
  const handleKeyDown = useCallback((e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      // Send the line with a newline so programs using readline/scanf get it
      onInput?.(inputValue + "\n");
      setInputValue("");
    }
  }, [inputValue, onInput]);

  // ── Determine current status text ───────────────────────
  const statusText = isRunning
    ? `● Running${language ? ` — ${language}` : ""}`
    : entries.length > 0
      ? "○ Exited"
      : null;

  return (
    <div className="terminal" role="region" aria-label="Interactive Terminal">

      {/* ── Header ── */}
      <div className="terminal__header">
        <span className="terminal__title">⚡ Interactive Terminal</span>
        <div className="terminal__controls">
          {statusText && (
            <span className={`terminal__indicator ${isRunning ? "running" : "exited"}`}>
              {isRunning ? "Running" : "Exited"}
            </span>
          )}
          {isRunning && (
            <button
              className="terminal__stop-btn"
              onClick={onStop}
              title="Stop process (SIGTERM → SIGKILL)"
              aria-label="Stop execution"
            >
              ■ Stop
            </button>
          )}
        </div>
      </div>

      {/* ── Output area ── */}
      <div className="terminal__output" ref={outputRef} aria-live="polite" aria-atomic="false">
        {/* Empty state hint */}
        {entries.length === 0 && !isRunning && (
          <p className="terminal__hint">
            Click ▶ Run Terminal to start an interactive session.
            <br />
            Your program's output will appear here in real-time.
          </p>
        )}

        {/* Output entries */}
        {entries.map((entry) => (
          <span
            key={entry.id}
            className={`terminal__line terminal__line--${entry.type}`}
          >
            {entry.text}
          </span>
        ))}
      </div>

      {/* ── Input bar ── */}
      <div className={`terminal__input-bar${!isRunning ? " terminal__input-bar--disabled" : ""}`}>
        <span className="terminal__prompt" aria-hidden="true">›</span>
        <input
          ref={inputRef}
          id="terminal-input"
          className="terminal__input"
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={!isRunning}
          placeholder={isRunning ? "Type input and press Enter…" : "No process running"}
          spellCheck={false}
          autoComplete="off"
          autoCorrect="off"
          aria-label="Terminal input"
        />
        {isRunning && (
          <span className="terminal__enter-hint" aria-hidden="true">⏎</span>
        )}
      </div>
    </div>
  );
}
