// ============================================================
// AIPairPanel.jsx — AI Pair Programmer floating panel
// Renders: action menu dropdown + suggestion banner + typing banner
// ============================================================

import React, { useState, useRef, useEffect } from "react";
import "./AIPairPanel.css";

const ACTIONS = [
  { id: "complete-function",  label: "Complete Function",   icon: "⚡", desc: "Fill in stub / partial functions" },
  { id: "explain-code",       label: "Explain Code",        icon: "💡", desc: "Add explanations as comments" },
  { id: "fix-bugs",           label: "Fix Bugs",            icon: "🐛", desc: "Detect and fix all bugs" },
  { id: "optimize-code",      label: "Optimize Code",       icon: "🚀", desc: "Improve time & space complexity" },
  { id: "generate-tests",     label: "Generate Tests",      icon: "🧪", desc: "Write comprehensive unit tests" },
  { id: "add-comments",       label: "Add Comments",        icon: "📝", desc: "Document code with comments" },
  { id: "refactor-code",      label: "Refactor Code",       icon: "♻️",  desc: "Clean & restructure code" },
  { id: "convert-language",   label: "Convert Language",    icon: "🔄", desc: "Translate to another language" },
  { id: "generate-docs",      label: "Generate Docs",       icon: "📚", desc: "Write full documentation" },
];

const LANGUAGE_OPTIONS = [
  { id: "python",     label: "Python" },
  { id: "javascript", label: "JavaScript" },
  { id: "typescript", label: "TypeScript" },
  { id: "java",       label: "Java" },
  { id: "cpp",        label: "C++" },
  { id: "go",         label: "Go" },
  { id: "rust",       label: "Rust" },
];

export default function AIPairPanel({
  isOpen,
  onClose,
  onAction,
  isLoading = false,   // NEW: Gemini API call in-flight
  isTyping,
  suggestion,
  onAccept,
  onReject,
  onDownloadPDF,       // NEW: PDF download handler
  selectedCode = "",
  language = "javascript",
}) {
  const [targetLanguage, setTargetLanguage] = useState("python");
  const [hoveredAction, setHoveredAction]   = useState(null);
  const menuRef = useRef(null);

  // Close panel when clicking outside
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        onClose();
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [isOpen, onClose]);

  const handleAction = (actionId) => {
    onAction(actionId, actionId === "convert-language" ? targetLanguage : null);
    onClose();
  };

  return (
    <>
      {/* ── Action Menu Dropdown ─────────────────────────────── */}
      {isOpen && !isTyping && !isLoading && (
        <div className="ai-pair__menu" ref={menuRef}>
          {/* Header */}
          <div className="ai-pair__menu-header">
            <div className="ai-pair__menu-title">
              <span className="ai-pair__menu-robot">🤖</span>
              <span>AI Pair Programmer</span>
            </div>
            {selectedCode && (
              <span className="ai-pair__selection-badge">
                ✂️ Working on selection
              </span>
            )}
            {!selectedCode && (
              <span className="ai-pair__fullfile-badge">
                📄 Entire file
              </span>
            )}
          </div>

          {/* Action grid */}
          <div className="ai-pair__actions-grid">
            {ACTIONS.map((action) => (
              <button
                key={action.id}
                className={`ai-pair__action-btn ${hoveredAction === action.id ? "hovered" : ""}`}
                onClick={() => handleAction(action.id)}
                onMouseEnter={() => setHoveredAction(action.id)}
                onMouseLeave={() => setHoveredAction(null)}
                title={action.desc}
              >
                <span className="ai-pair__action-icon">{action.icon}</span>
                <div className="ai-pair__action-text">
                  <span className="ai-pair__action-label">{action.label}</span>
                  <span className="ai-pair__action-desc">{action.desc}</span>
                </div>
                <span className="ai-pair__action-arrow">›</span>
              </button>
            ))}
          </div>

          {/* Language conversion target */}
          <div className="ai-pair__convert-row">
            <span className="ai-pair__convert-label">🔄 Convert target:</span>
            <select
              className="ai-pair__convert-select"
              value={targetLanguage}
              onChange={(e) => setTargetLanguage(e.target.value)}
            >
              {LANGUAGE_OPTIONS.filter((l) => l.id !== language).map((l) => (
                <option key={l.id} value={l.id}>{l.label}</option>
              ))}
            </select>
          </div>

          <div className="ai-pair__menu-footer">
            <span>Press <kbd>Ctrl+I</kbd> to close</span>
            <span className="ai-pair__gemini-badge">✨ AI Ready</span>
          </div>
        </div>
      )}

      {/* ── AI Loading Banner (API call in-flight) ────── */}
      {isLoading && (
        <div className="ai-pair__loading-banner">
          <div className="ai-pair__loading-left">
            <div className="ai-pair__typing-avatar">
              <span>✨</span>
              <span className="ai-pair__typing-pulse" />
            </div>
            <div>
              <div className="ai-pair__typing-name">AI Assistant is thinking…</div>
              <div className="ai-pair__typing-status">
                Generating Suggestions…
                <span className="ai-pair__dot-1">.</span>
                <span className="ai-pair__dot-2">.</span>
                <span className="ai-pair__dot-3">.</span>
              </div>
            </div>
          </div>
          <div className="ai-pair__typing-progress">
            <div className="ai-pair__loading-bar" />
          </div>
        </div>
      )}

      {/* ── AI Typing Banner ─────────────────────────────────── */}
      {isTyping && (
        <div className="ai-pair__typing-banner">
          <div className="ai-pair__typing-left">
            <div className="ai-pair__typing-avatar">
              <span>🤖</span>
              <span className="ai-pair__typing-pulse" />
            </div>
            <div>
              <div className="ai-pair__typing-name">AI Pair Programmer</div>
              <div className="ai-pair__typing-status">
                editing code
                <span className="ai-pair__dot-1">.</span>
                <span className="ai-pair__dot-2">.</span>
                <span className="ai-pair__dot-3">.</span>
              </div>
            </div>
          </div>
          <div className="ai-pair__typing-progress">
            <div className="ai-pair__typing-bar" />
          </div>
        </div>
      )}

      {/* ── Suggestion Banner (Accept / Reject) ──────────────── */}
      {suggestion && !isTyping && !isLoading && (
        <div className="ai-pair__suggestion-banner">
          <div className="ai-pair__suggestion-left">
            <div className="ai-pair__suggestion-icon">🤖</div>
            <div className="ai-pair__suggestion-info">
              <div className="ai-pair__suggestion-title">
                AI Suggestion
                {suggestion.source === "gemini" && (
                  <span className="ai-pair__gemini-tag">✨ AI Assistant</span>
                )}
              </div>
              <div className="ai-pair__suggestion-desc">
                {suggestion.explanation}
              </div>
            </div>
          </div>

          <div className="ai-pair__suggestion-actions">
            {suggestion.hasPDF && onDownloadPDF && (
              <button
                className="ai-pair__pdf-btn"
                onClick={onDownloadPDF}
                title="Download full Code Documentation PDF to your computer"
              >
                <span>📄</span>
                <span>Download PDF</span>
              </button>
            )}
            <button
              className="ai-pair__accept-btn"
              onClick={onAccept}
              title="Accept this AI change"
            >
              <span>✓</span>
              <span>Accept</span>
              <kbd>Tab</kbd>
            </button>
            <button
              className="ai-pair__reject-btn"
              onClick={onReject}
              title="Reject and restore original code"
            >
              <span>✕</span>
              <span>Reject</span>
              <kbd>Esc</kbd>
            </button>
          </div>
        </div>
      )}
    </>
  );
}
