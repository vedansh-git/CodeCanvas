// ============================================================
// ProblemPanel.jsx — Full 2-Column Interactive Problem Workspace
// Replaces narrow single-column layout with a 100% width 2-column view
// ============================================================

import React, { useState, useEffect } from "react";
import "./ProblemPanel.css";

// Difficulty badge colors
const DIFFICULTY_COLORS = {
  Easy:   { bg: "rgba(0, 217, 126, 0.15)", color: "#00d97e", border: "rgba(0, 217, 126, 0.35)" },
  Medium: { bg: "rgba(255, 209, 102, 0.15)", color: "#ffd166", border: "rgba(255, 209, 102, 0.35)" },
  Hard:   { bg: "rgba(255, 77, 106, 0.15)", color: "#ff4d6a", border: "rgba(255, 77, 106, 0.35)" },
};

const LANGUAGES = [
  { id: "javascript", label: "JavaScript" },
  { id: "python",     label: "Python" },
  { id: "java",       label: "Java" },
  { id: "cpp",        label: "C++" },
];

export default function ProblemPanel({
  problems = [],
  selectedProblemId,
  onSelectProblem,
  onLoadStarter,
  currentLanguage = "javascript",
}) {
  const [search, setSearch] = useState("");
  const [difficultyFilter, setDifficultyFilter] = useState("All");
  const [previewLang, setPreviewLang] = useState(currentLanguage || "javascript");
  const [copied, setCopied] = useState(false);

  // Sync preview language when currentLanguage prop changes
  useEffect(() => {
    if (currentLanguage) {
      setPreviewLang(currentLanguage);
    }
  }, [currentLanguage]);

  // Default selection if none is active
  const activeProblemId = selectedProblemId || (problems.length > 0 ? problems[0].id : null);
  const selectedProblem = problems.find((p) => p.id === activeProblemId) || problems[0] || null;

  // Automatically trigger onSelectProblem on mount if none selected
  useEffect(() => {
    if (!selectedProblemId && problems.length > 0 && onSelectProblem) {
      onSelectProblem(problems[0].id);
    }
  }, [problems, selectedProblemId, onSelectProblem]);

  // Filter problems by search & difficulty
  const filtered = problems.filter((p) => {
    const matchesSearch =
      p.title.toLowerCase().includes(search.toLowerCase()) ||
      p.category.toLowerCase().includes(search.toLowerCase());
    const matchesDiff =
      difficultyFilter === "All" || p.difficulty.toLowerCase() === difficultyFilter.toLowerCase();
    return matchesSearch && matchesDiff;
  });

  const handleSelectProblem = (problem) => {
    if (onSelectProblem) {
      onSelectProblem(problem.id);
    }
  };

  const handleLoadStarter = () => {
    if (!selectedProblem) return;
    const starter =
      selectedProblem.starterCode?.[previewLang] ||
      selectedProblem.starterCode?.[currentLanguage] ||
      `// Write your solution for ${selectedProblem.title} here\n`;
    if (onLoadStarter) {
      onLoadStarter(starter);
    }
  };

  const handleCopyCode = () => {
    if (!selectedProblem) return;
    const codeToCopy =
      selectedProblem.starterCode?.[previewLang] ||
      `// No starter code available for ${previewLang}`;
    navigator.clipboard.writeText(codeToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="problems-workspace">
      {/* ── LEFT SIDEBAR: PROBLEM DIRECTORY ────────────────────────── */}
      <aside className="problems-sidebar">
        <div className="problems-sidebar__header">
          <div className="problems-sidebar__title-row">
            <span className="problems-sidebar__title">📋 Problems Directory</span>
            <span className="problems-sidebar__count">{problems.length} total</span>
          </div>

          {/* Search Bar */}
          <div className="problems-sidebar__search-wrap">
            <span className="problems-sidebar__search-icon">🔍</span>
            <input
              className="problems-sidebar__search"
              type="text"
              placeholder="Search by title or category..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button className="problems-sidebar__search-clear" onClick={() => setSearch("")}>
                ✕
              </button>
            )}
          </div>

          {/* Difficulty Filter Chips */}
          <div className="problems-sidebar__filters">
            {["All", "Easy", "Medium", "Hard"].map((diff) => (
              <button
                key={diff}
                className={`problems-filter-chip ${difficultyFilter === diff ? "active" : ""} ${diff.toLowerCase()}`}
                onClick={() => setDifficultyFilter(diff)}
              >
                {diff}
              </button>
            ))}
          </div>
        </div>

        {/* Problem List Cards */}
        <div className="problems-sidebar__list">
          {filtered.map((problem) => {
            const diffStyle = DIFFICULTY_COLORS[problem.difficulty] || DIFFICULTY_COLORS.Easy;
            const isSelected = problem.id === activeProblemId;
            return (
              <div
                key={problem.id}
                className={`problem-card ${isSelected ? "selected" : ""}`}
                onClick={() => handleSelectProblem(problem)}
              >
                <div className="problem-card__top">
                  <span className="problem-card__title">{problem.title}</span>
                  <span
                    className="problem-card__diff"
                    style={{
                      background: diffStyle.bg,
                      color: diffStyle.color,
                      border: `1px solid ${diffStyle.border}`,
                    }}
                  >
                    {problem.difficulty}
                  </span>
                </div>
                <div className="problem-card__bottom">
                  <span className="problem-card__category">🏷️ {problem.category}</span>
                  {isSelected && <span className="problem-card__active-badge">Active</span>}
                </div>
              </div>
            );
          })}

          {filtered.length === 0 && (
            <div className="problems-sidebar__empty">
              <span>🔍 No problems found</span>
              <p>Try clearing your search query or filter.</p>
            </div>
          )}
        </div>
      </aside>

      {/* ── RIGHT MAIN PANEL: PROBLEM DETAILS & STARTER WORKSPACE ── */}
      <main className="problems-main">
        {selectedProblem ? (
          <div className="problems-detail">
            {/* Header & Action Bar */}
            <div className="problems-detail__header">
              <div className="problems-detail__title-group">
                <h1 className="problems-detail__title">{selectedProblem.title}</h1>
                <div className="problems-detail__tags">
                  <span
                    className="problems-detail__diff-badge"
                    style={{
                      background: DIFFICULTY_COLORS[selectedProblem.difficulty]?.bg,
                      color: DIFFICULTY_COLORS[selectedProblem.difficulty]?.color,
                      border: `1px solid ${DIFFICULTY_COLORS[selectedProblem.difficulty]?.border}`,
                    }}
                  >
                    {selectedProblem.difficulty}
                  </span>
                  <span className="problems-detail__category-badge">
                    📂 {selectedProblem.category}
                  </span>
                  <span className="problems-detail__id-badge">
                    #Problem-{selectedProblem.id}
                  </span>
                </div>
              </div>

              {/* Load Code to Editor Button */}
              <button className="problems-detail__load-btn" onClick={handleLoadStarter}>
                ⚡ Load Code to Editor
              </button>
            </div>

            {/* Scrollable Content Workspace */}
            <div className="problems-detail__content">
              {/* Problem Description */}
              <section className="problems-section">
                <h2 className="problems-section__title">📌 Problem Description</h2>
                <div className="problems-detail__description">
                  {selectedProblem.description}
                </div>
              </section>

              {/* Example Test Cases */}
              {selectedProblem.examples && selectedProblem.examples.length > 0 && (
                <section className="problems-section">
                  <h2 className="problems-section__title">💡 Example Test Cases</h2>
                  <div className="problems-detail__examples">
                    {selectedProblem.examples.map((ex, index) => (
                      <div key={index} className="example-card">
                        <div className="example-card__header">Example {index + 1}</div>
                        <div className="example-card__body">
                          <div className="example-card__block">
                            <span className="example-card__label">Input:</span>
                            <pre className="example-card__code">{ex.input}</pre>
                          </div>
                          <div className="example-card__block">
                            <span className="example-card__label">Output:</span>
                            <pre className="example-card__code output-highlight">{ex.output}</pre>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Algorithm Hints */}
              {selectedProblem.hints && selectedProblem.hints.length > 0 && (
                <section className="problems-section">
                  <h2 className="problems-section__title">💡 Hints & Insights</h2>
                  <div className="problems-detail__hints-box">
                    <ul className="problems-detail__hints-list">
                      {selectedProblem.hints.map((hint, idx) => (
                        <li key={idx} className="problems-detail__hint-item">
                          {hint}
                        </li>
                      ))}
                    </ul>
                  </div>
                </section>
              )}

              {/* Starter Code Preview */}
              <section className="problems-section">
                <div className="problems-starter-header">
                  <h2 className="problems-section__title">💻 Starter Code Preview</h2>

                  <div className="problems-starter-actions">
                    {/* Language Selector */}
                    <div className="problems-starter-tabs">
                      {LANGUAGES.map((lang) => (
                        <button
                          key={lang.id}
                          className={`starter-tab ${previewLang === lang.id ? "active" : ""}`}
                          onClick={() => setPreviewLang(lang.id)}
                        >
                          {lang.label}
                        </button>
                      ))}
                    </div>

                    {/* Copy Button */}
                    <button className="problems-copy-btn" onClick={handleCopyCode}>
                      {copied ? "✓ Copied!" : "📋 Copy"}
                    </button>
                  </div>
                </div>

                <div className="problems-code-preview">
                  <pre className="problems-code-block">
                    <code>
                      {selectedProblem.starterCode?.[previewLang] ||
                        `// No starter code snippet available for ${previewLang}`}
                    </code>
                  </pre>
                </div>
              </section>
            </div>
          </div>
        ) : (
          <div className="problems-main__empty">
            <span>📋 Select a problem from the left sidebar</span>
          </div>
        )}
      </main>
    </div>
  );
}
