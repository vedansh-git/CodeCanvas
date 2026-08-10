// ============================================================
// OutputPanel.jsx — Displays code execution output from Judge0
// ============================================================

import React from "react";
import "./OutputPanel.css";

export default function OutputPanel({ output, onClose }) {
  if (!output) return null;

  // Determine status color
  const statusId   = output.status?.id;
  const statusDesc = output.status?.description || "Unknown";

  let statusClass = "output__status--neutral";
  if (statusId === 3) statusClass = "output__status--success";   // Accepted
  else if (statusId >= 4) statusClass = "output__status--error"; // Various errors

  const stdout = output.stdout?.trim();
  const stderr = output.stderr?.trim();
  const msg    = output.message;

  return (
    <div className="output">
      <div className="output__header">
        <div className="output__title">
          ⚡ Output
          <span className={`output__status ${statusClass}`}>{statusDesc}</span>
          {output.time && (
            <span className="output__meta">{output.time}s</span>
          )}
          {output.memory && (
            <span className="output__meta">{(output.memory / 1024).toFixed(1)} MB</span>
          )}
        </div>
        <button className="output__close" onClick={onClose} title="Close output">✕</button>
      </div>

      <div className="output__body">
        {/* Informational message (e.g. "not configured") */}
        {msg && <pre className="output__block output__block--info">{msg}</pre>}

        {/* stdout */}
        {stdout && (
          <div>
            <span className="output__label">stdout</span>
            <pre className="output__block">{stdout}</pre>
          </div>
        )}

        {/* stderr */}
        {stderr && (
          <div>
            <span className="output__label output__label--err">stderr</span>
            <pre className="output__block output__block--err">{stderr}</pre>
          </div>
        )}

        {/* Nothing to show */}
        {!stdout && !stderr && !msg && (
          <p className="output__empty">Program produced no output.</p>
        )}
      </div>
    </div>
  );
}
