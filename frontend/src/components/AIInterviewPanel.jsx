// ============================================================
// AIInterviewPanel.jsx — Placement AI Technical Interviewer Mode
// ============================================================

import React, { useState, useEffect, useRef, useCallback } from "react";
import CodeEditor from "./CodeEditor";
import OutputPanel from "./OutputPanel";
import StdinPanel from "./StdinPanel";
import Terminal from "./Terminal";
import { LANGUAGES } from "../utils/utils";
import "./AIInterviewPanel.css";

const SERVER_URL = process.env.REACT_APP_SERVER_URL || "http://localhost:5000";

// ── Simple inline markdown renderer (bold, code, newlines, bullets) ─────────
function renderMarkdown(text) {
  if (!text) return null;
  const paragraphs = text.split(/\n\n+/);
  return paragraphs.map((para, pi) => {
    const lines = para.split("\n");
    const isBulletBlock = lines.some((l) => /^[•\-*]|\d+\./.test(l.trim()));

    if (isBulletBlock) {
      return (
        <ul key={pi} className="ai-msg__list">
          {lines.map((line, li) => {
            const clean = line.replace(/^[•\-*]\s*/, "").replace(/^\d+\.\s*/, "");
            return clean.trim() ? (
              <li key={li}>{inlineFormat(clean)}</li>
            ) : null;
          })}
        </ul>
      );
    }

    const lineNodes = lines.flatMap((line, li) => [
      inlineFormat(line),
      li < lines.length - 1 ? <br key={`br-${li}`} /> : null,
    ]);
    return <p key={pi} className="ai-msg__para">{lineNodes}</p>;
  });
}

function inlineFormat(text) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**"))
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("*") && part.endsWith("*"))
      return <em key={i}>{part.slice(1, -1)}</em>;
    if (part.startsWith("`") && part.endsWith("`"))
      return <code key={i} className="ai-msg__code">{part.slice(1, -1)}</code>;
    return part;
  });
}

// ── Quick-reply chips to make chat feel natural ─────────────────────────────
const QUICK_REPLIES = [
  "Give me a hint",
  "What's the time complexity?",
  "How do I approach this?",
  "Look at my code",
  "What edge cases should I check?",
  "How can I optimize this?",
];

export default function AIInterviewPanel({
  code = "",
  language = "javascript",
  onChange,
  onLanguageChange,
  socketRef,
  roomId,
  username,
  users = [],
  hasEditPermission = true,
  onEditorMount,
  handleRunCode,
  isRunning = false,
  output,
  setOutput,
  stdin,
  setStdin,
  executionMode = "batch",
  setExecutionMode,
  terminalEntries = [],
  isTerminalRunning = false,
  handleTerminalStart,
  handleTerminalInput,
  handleTerminalStop,
  onLoadStarter,
  currentCode = "",
  currentLanguage = "javascript",
}) {
  const activeCode = code || currentCode;
  const activeLang = language || currentLanguage;

  // Stage: "start" | "active" | "evaluating" | "results"
  const [stage, setStage]               = useState("start");
  const [difficulty, setDifficulty]     = useState("Any");
  const [question, setQuestion]         = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [userInput, setUserInput]       = useState("");
  const [timerSeconds, setTimerSeconds] = useState(900);
  const [isThinking, setIsThinking]     = useState(false);
  const [evaluation, setEvaluation]     = useState(null);
  const [showQuickReplies, setShowQuickReplies] = useState(true);

  // Side-by-side CodeMentor AI Panel state
  const [isMentorOpen, setIsMentorOpen] = useState(true);

  const chatEndRef   = useRef(null);
  const inputRef     = useRef(null);
  const timerRef     = useRef(null);

  // ── Auto scroll ───────────────────────────────────────────
  useEffect(() => {
    if (isMentorOpen) {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [chatMessages, isThinking, isMentorOpen]);

  // ── Placement Countdown Timer ─────────────────────────────
  useEffect(() => {
    if (stage !== "active") return;
    timerRef.current = setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timerRef.current);
          handleEvaluateInterview();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, [stage]);

  // ── Start Interview ────────────────────────────────────────
  const handleStartInterview = async () => {
    setIsThinking(true);
    try {
      const res = await fetch(`${SERVER_URL}/api/interview/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ difficulty }),
      });
      const qData = await res.json();
      setQuestion(qData);
      setTimerSeconds(900);
      setShowQuickReplies(true);
      setIsMentorOpen(true);
      setChatMessages([
        {
          sender: "ai",
          text: `Welcome! I'm your AI interviewer for today's session.\n\nYour problem is **"${qData.title}"** (${qData.difficulty}) — a classic question asked at ${qData.companies?.slice(0, 3).join(", ")} and more.\n\nRead the problem statement on the left, write your solution in the code editor, and feel free to discuss your approach with me anytime. I'll analyse your code as you write it. Good luck! 🚀`,
        },
      ]);
      setStage("active");
      setTimeout(() => inputRef.current?.focus(), 100);
    } catch (err) {
      alert("Failed to start AI interview. Is the server running?");
    } finally {
      setIsThinking(false);
    }
  };

  // ── Send chat message ──────────────────────────────────────
  const handleSendMessage = useCallback(async (overrideText) => {
    const text = (overrideText ?? userInput).trim();
    if (!text || isThinking || !question) return;

    setUserInput("");
    setShowQuickReplies(false);
    const newHistory = [...chatMessages, { sender: "user", text }];
    setChatMessages(newHistory);
    setIsThinking(true);

    try {
      const res = await fetch(`${SERVER_URL}/api/interview/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionId: question.id,
          userMessage: text,
          code: activeCode,
          language: activeLang,
          history: newHistory,
        }),
      });
      const data = await res.json();
      setChatMessages((prev) => [...prev, { sender: "ai", text: data.reply, source: data.source }]);
    } catch (err) {
      setChatMessages((prev) => [
        ...prev,
        { sender: "ai", text: "Sorry, I couldn't reach the AI service right now. Check your internet connection and try again." },
      ]);
    } finally {
      setIsThinking(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [userInput, chatMessages, isThinking, question, activeCode, activeLang]);

  // ── Quick reply chip click ──────────────────────────────────
  const handleQuickReply = (reply) => {
    handleSendMessage(reply);
  };

  // ── Hint shortcut ──────────────────────────────────────────
  const handleAskHint = () => handleSendMessage("Can you give me a hint without giving away the answer?");

  // ── Load starter code ──────────────────────────────────────
  const handleLoadStarterCode = () => {
    if (question?.starterCode?.[activeLang]) {
      const starter = question.starterCode[activeLang];
      if (onChange) {
        onChange(starter);
      } else if (onLoadStarter) {
        onLoadStarter(starter);
      }
    }
  };

  // ── Evaluate ───────────────────────────────────────────────
  const handleEvaluateInterview = async () => {
    if (!question) return;
    clearInterval(timerRef.current);
    setStage("evaluating");
    try {
      const res = await fetch(`${SERVER_URL}/api/interview/evaluate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionId: question.id,
          code: activeCode,
          language: activeLang,
          chatHistory: chatMessages,
          timeSpentSeconds: 900 - timerSeconds,
        }),
      });
      const evalData = await res.json();
      setEvaluation(evalData);
      setStage("results");
    } catch (err) {
      alert("Evaluation failed. Please try again.");
      setStage("active");
    }
  };

  const formatTimer = (secs) => {
    const m = Math.floor(secs / 60).toString().padStart(2, "0");
    const s = (secs % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  const timerClass = timerSeconds < 60
    ? "ai-interview__timer--critical"
    : timerSeconds < 180
    ? "ai-interview__timer--warning"
    : "";

  const getScoreGrade = (score) => {
    if (score >= 85) return { label: "Excellent 🏆", color: "#4ade80" };
    if (score >= 70) return { label: "Good ✅", color: "#60a5fa" };
    if (score >= 50) return { label: "Average ⚡", color: "#fbbf24" };
    return { label: "Needs Practice 📚", color: "#f87171" };
  };

  // ── RENDER 1: START SCREEN ──────────────────────────────────
  if (stage === "start") {
    return (
      <div className="ai-interview">
        <div className="ai-interview__start-card">
          <div className="ai-interview__hero-icon">🤖</div>
          <h2 className="ai-interview__title">AI Placement Technical Interview</h2>
          <p className="ai-interview__subtitle">
            Practice real DSA placement interview problems. Discuss your approach, ask for hints, write and run your code side by side — then get a detailed AI evaluation of your solution.
          </p>

          <div className="ai-interview__feature-list">
            <div className="ai-interview__feature-item">
              <span className="ai-interview__feature-icon">💻</span>
              <span>Side-by-side IDE — view question & write code simultaneously</span>
            </div>
            <div className="ai-interview__feature-item">
              <span className="ai-interview__feature-icon">🤖</span>
              <span>Toggleable CodeMentor AI side panel for real-time guidance</span>
            </div>
            <div className="ai-interview__feature-item">
              <span className="ai-interview__feature-icon">🔍</span>
              <span>AI reads your code and evaluates correctness & complexity</span>
            </div>
            <div className="ai-interview__feature-item">
              <span className="ai-interview__feature-icon">🏢</span>
              <span>Questions from top companies like Google, Amazon, Microsoft</span>
            </div>
          </div>

          <div className="ai-interview__config-row">
            <label>Difficulty:</label>
            <div className="ai-interview__diff-btns">
              {["Any", "Easy", "Medium"].map((d) => (
                <button
                  key={d}
                  className={`ai-interview__diff-btn ${difficulty === d ? "active" : ""}`}
                  onClick={() => setDifficulty(d)}
                >
                  {d === "Any" ? "🎲 Any" : d === "Easy" ? "🟢 Easy" : "🟡 Medium"}
                </button>
              ))}
            </div>
          </div>

          <button
            className="ai-interview__start-btn"
            onClick={handleStartInterview}
            disabled={isThinking}
          >
            {isThinking ? (
              <><span className="ai-interview__spinner-sm" /> Preparing Interview…</>
            ) : (
              "🚀 Start Interview"
            )}
          </button>
        </div>
      </div>
    );
  }

  // ── RENDER 2: EVALUATING SCREEN ────────────────────────────
  if (stage === "evaluating") {
    return (
      <div className="ai-interview ai-interview--center">
        <div className="ai-interview__evaluating-card">
          <div className="ai-interview__eval-spinner" />
          <h3>🤖 Reading & Evaluating Your Code…</h3>
          <p>The AI is analysing your submitted code — checking correctness, time complexity, space complexity, and your communication during the session.</p>
          <div className="ai-interview__eval-steps">
            <div className="ai-interview__eval-step">📖 Reading code structure…</div>
            <div className="ai-interview__eval-step">🔍 Checking algorithm correctness…</div>
            <div className="ai-interview__eval-step">⚡ Comparing Time & Space Complexity…</div>
            <div className="ai-interview__eval-step">🗣️ Evaluating communication…</div>
          </div>
        </div>
      </div>
    );
  }

  // ── RENDER 3: RESULTS SCORECARD ────────────────────────────
  if (stage === "results" && evaluation) {
    const grade = getScoreGrade(evaluation.overallScore);
    const tcMatch = evaluation.userTimeComplexity?.replace(/\s/g, "") === evaluation.optimalTimeComplexity?.replace(/\s/g, "");
    const scMatch = evaluation.userSpaceComplexity?.replace(/\s/g, "") === evaluation.optimalSpaceComplexity?.replace(/\s/g, "");

    return (
      <div className="ai-interview">
        <div className="ai-interview__scorecard">

          {/* Header */}
          <div className="ai-interview__overall-banner">
            <div>
              <div className="ai-interview__result-label">Interview Complete</div>
              <h2 className="ai-interview__result-title">{question?.title}</h2>
              <div className="ai-interview__grade-badge" style={{ color: grade.color }}>
                {grade.label}
              </div>
            </div>
            <div className="ai-interview__score-circle" style={{ borderColor: grade.color }}>
              <span className="ai-interview__score-num" style={{ color: grade.color }}>
                {evaluation.overallScore}
              </span>
              <span className="ai-interview__score-denom">/100</span>
            </div>
          </div>

          {/* Score bars */}
          <div className="ai-interview__score-bars">
            {[
              { label: "💻 Code Quality", val: evaluation.codeScore, max: 10 },
              { label: "⚡ Efficiency (TC/SC)", val: evaluation.complexityScore, max: 10 },
              { label: "🗣️ Communication", val: evaluation.communicationScore, max: 10 },
            ].map(({ label, val, max }) => (
              <div key={label} className="ai-interview__score-bar-row">
                <div className="ai-interview__score-bar-label">
                  <span>{label}</span>
                  <span className="ai-interview__score-bar-val">{val}/{max}</span>
                </div>
                <div className="ai-interview__score-bar-track">
                  <div
                    className="ai-interview__score-bar-fill"
                    style={{ width: `${(val / max) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Complexity */}
          <div className="ai-interview__complexity-box">
            <h4>⏱️ Complexity Analysis</h4>
            <div className="ai-interview__tc-grid">
              <div className={`ai-interview__tc-cell ${tcMatch ? "match" : "mismatch"}`}>
                <div className="ai-interview__tc-cell-label">Your Time</div>
                <div className="ai-interview__tc-cell-val">{evaluation.userTimeComplexity}</div>
              </div>
              <div className="ai-interview__tc-cell optimal">
                <div className="ai-interview__tc-cell-label">Optimal Time</div>
                <div className="ai-interview__tc-cell-val">{evaluation.optimalTimeComplexity}</div>
              </div>
              <div className={`ai-interview__tc-cell ${scMatch ? "match" : "mismatch"}`}>
                <div className="ai-interview__tc-cell-label">Your Space</div>
                <div className="ai-interview__tc-cell-val">{evaluation.userSpaceComplexity}</div>
              </div>
              <div className="ai-interview__tc-cell optimal">
                <div className="ai-interview__tc-cell-label">Optimal Space</div>
                <div className="ai-interview__tc-cell-val">{evaluation.optimalSpaceComplexity}</div>
              </div>
            </div>
            <p className="ai-interview__complexity-text">{evaluation.complexityAnalysis}</p>
          </div>

          {/* Detailed AI feedback */}
          <div className="ai-interview__feedback-block">
            <h4>🤖 AI Feedback</h4>
            <p className="ai-interview__feedback-text">{evaluation.detailedFeedback}</p>
          </div>

          {/* Strengths */}
          <div className="ai-interview__feedback-section">
            <h4>✅ What You Did Well</h4>
            <ul className="ai-interview__bullet-list">
              {evaluation.strengths?.map((s, i) => (
                <li key={i} className="ai-interview__bullet-item ai-interview__bullet-item--good">{s}</li>
              ))}
            </ul>
          </div>

          {/* Improvements */}
          <div className="ai-interview__feedback-section">
            <h4>🔧 How to Improve</h4>
            <ul className="ai-interview__bullet-list">
              {evaluation.improvements?.map((imp, i) => (
                <li key={i} className="ai-interview__bullet-item ai-interview__bullet-item--improve">{imp}</li>
              ))}
            </ul>
          </div>

          {/* Source badge */}
          {evaluation.source && (
            <div className="ai-interview__source-note">
              {evaluation.source === "gemini" ? "✨ AI Ready" : "🤖 Offline AI Engine"}
            </div>
          )}

          {/* Buttons */}
          <div className="ai-interview__result-actions">
            <button className="ai-interview__btn-submit" onClick={handleStartInterview}>
              🔄 Try Another Question
            </button>
            <button className="ai-interview__btn-secondary" onClick={() => setStage("active")}>
              🔙 Review Code
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── RENDER 4: ACTIVE INTERVIEW ──────────────────────────────
  return (
    <div className="ai-interview">
      <div className="ai-interview__active-layout">

        {/* Top Control Bar */}
        <div className="ai-interview__top-bar">
          <div className={`ai-interview__timer ${timerClass}`}>
            <span className="ai-interview__timer-icon">{timerSeconds < 60 ? "🔴" : timerSeconds < 180 ? "🟡" : "⏱️"}</span>
            <span>{formatTimer(timerSeconds)}</span>
          </div>

          <div className="ai-interview__actions">
            <button className="ai-interview__btn-secondary" onClick={handleAskHint} disabled={isThinking}>
              💡 Hint
            </button>
            {question?.starterCode?.[activeLang] && (
              <button
                className="ai-interview__btn-secondary"
                onClick={handleLoadStarterCode}
                title="Load starter template into the code editor"
              >
                📄 Starter
              </button>
            )}

            {/* Stylish CodeMentor AI Toggle Button */}
            <button
              className={`ai-interview__mentor-toggle-btn ${isMentorOpen ? "active" : ""}`}
              onClick={() => setIsMentorOpen((v) => !v)}
              title={isMentorOpen ? "Hide CodeMentor AI Panel" : "Show CodeMentor AI Panel"}
            >
              <span className="ai-interview__mentor-toggle-icon">🤖</span>
              <span className="ai-interview__mentor-toggle-text">CodeMentor AI</span>
              {isThinking ? (
                <span className="ai-interview__mentor-pulse-thinking" title="Thinking…" />
              ) : (
                <span className="ai-interview__mentor-status-dot" />
              )}
            </button>

            <button className="ai-interview__btn-submit" onClick={handleEvaluateInterview}>
              ✅ Submit
            </button>
          </div>
        </div>

        {/* Main Workspace (Side-by-Side: Question + Code Editor + CodeMentor AI Panel) */}
        <div className="ai-interview__main-workspace">

          {/* Question Details Column */}
          {question && (
            <div className="ai-interview__question-col">
              <div className="ai-interview__meta-row">
                <span className="ai-interview__source-badge">📌 {question.source}</span>
                <span className={`ai-interview__diff-tag ai-interview__diff-tag--${question.difficulty?.toLowerCase()}`}>
                  {question.difficulty}
                </span>
              </div>
              <div className="ai-interview__companies-row">
                {question.companies?.map((c) => (
                  <span key={c} className="ai-interview__company-pill">{c}</span>
                ))}
              </div>
              <h3 className="ai-interview__q-title">{question.title}</h3>
              <p className="ai-interview__q-desc">{question.description}</p>

              {question.examples?.length > 0 && (
                <div className="ai-interview__examples">
                  {question.examples.map((ex, i) => (
                    <div key={i} className="ai-interview__example">
                      <div><span className="ai-interview__ex-label">Input:</span> <code>{ex.input}</code></div>
                      <div><span className="ai-interview__ex-label">Output:</span> <code>{ex.output}</code></div>
                    </div>
                  ))}
                </div>
              )}

              <div className="ai-interview__complexity-targets">
                <span>⏱️ Target TC: <strong>{question.optimalTimeComplexity}</strong></span>
                <span>💾 Target SC: <strong>{question.optimalSpaceComplexity}</strong></span>
              </div>
            </div>
          )}

          {/* Code Editor Column */}
          <div className="ai-interview__editor-col">
            <div className="ai-interview__editor-header">
              <div className="ai-interview__editor-toolbar">
                {onLanguageChange && (
                  <select
                    className="room__lang-select"
                    value={activeLang}
                    onChange={onLanguageChange}
                    disabled={!hasEditPermission}
                  >
                    {LANGUAGES.map((l) => (
                      <option key={l.id} value={l.id}>{l.label}</option>
                    ))}
                  </select>
                )}

                {setExecutionMode && (
                  <div className="room__mode-toggle">
                    <button
                      className={`room__mode-btn ${executionMode === "batch" ? "active" : ""}`}
                      onClick={() => setExecutionMode("batch")}
                    >
                      Batch
                    </button>
                    <button
                      className={`room__mode-btn ${executionMode === "interactive" ? "active" : ""}`}
                      onClick={() => setExecutionMode("interactive")}
                    >
                      Terminal
                    </button>
                  </div>
                )}

                {executionMode === "batch" ? (
                  <button
                    className="room__run-btn"
                    onClick={handleRunCode}
                    disabled={isRunning || !hasEditPermission}
                  >
                    {isRunning ? "⏳ Running…" : "▶ Run"}
                  </button>
                ) : (
                  <button
                    className="room__run-btn--terminal"
                    onClick={isTerminalRunning ? handleTerminalStop : handleTerminalStart}
                    disabled={!hasEditPermission}
                  >
                    {isTerminalRunning ? "■ Stop" : "▶ Run Terminal"}
                  </button>
                )}
              </div>
            </div>

            <div className="ai-interview__editor-wrap">
              <CodeEditor
                code={activeCode}
                language={activeLang}
                onChange={onChange}
                socketRef={socketRef}
                roomId={roomId}
                username={username}
                users={users}
                onEditorMount={onEditorMount}
                readOnly={!hasEditPermission}
              />
            </div>

            {executionMode === "batch" && setStdin && (
              <StdinPanel stdin={stdin} onChange={setStdin} />
            )}
            {executionMode === "batch" && output && setOutput && (
              <OutputPanel output={output} onClose={() => setOutput(null)} />
            )}
            {executionMode === "interactive" && (
              <Terminal
                entries={terminalEntries}
                isRunning={isTerminalRunning}
                onInput={handleTerminalInput}
                onStop={handleTerminalStop}
                language={activeLang}
              />
            )}
          </div>

          {/* CodeMentor AI Side Panel (Slide-out / Toggleable) */}
          <div className={`ai-interview__mentor-panel ${isMentorOpen ? "open" : "closed"}`}>
            <div className="ai-interview__mentor-panel-header">
              <div className="ai-interview__chat-header-info">
                <span className="ai-interview__chat-avatar">🤖</span>
                <div>
                  <div className="ai-interview__chat-name">CodeMentor AI</div>
                  <div className="ai-interview__chat-status">
                    {isThinking ? "thinking…" : "online"}
                  </div>
                </div>
              </div>
              <button
                className="ai-interview__mentor-close-btn"
                onClick={() => setIsMentorOpen(false)}
                title="Close CodeMentor AI"
              >
                ✕
              </button>
            </div>

            <div className="ai-interview__chat-messages">
              {chatMessages.map((msg, idx) => (
                <div key={idx} className={`ai-interview__msg ai-interview__msg--${msg.sender}`}>
                  {msg.sender === "ai" && (
                    <div className="ai-interview__msg-avatar">🤖</div>
                  )}
                  <div className="ai-interview__msg-bubble">
                    {msg.sender === "ai" ? renderMarkdown(msg.text) : msg.text}
                    {msg.source && (
                      <div className="ai-interview__msg-source">
                        {msg.source === "gemini" ? "✨ AI Assistant" : "🤖 AI"}
                      </div>
                    )}
                  </div>
                  {msg.sender === "user" && (
                    <div className="ai-interview__msg-avatar ai-interview__msg-avatar--user">👤</div>
                  )}
                </div>
              ))}

              {isThinking && (
                <div className="ai-interview__msg ai-interview__msg--ai">
                  <div className="ai-interview__msg-avatar">🤖</div>
                  <div className="ai-interview__msg-bubble ai-interview__msg-bubble--thinking">
                    <span className="ai-interview__dot-1" />
                    <span className="ai-interview__dot-2" />
                    <span className="ai-interview__dot-3" />
                  </div>
                </div>
              )}

              <div ref={chatEndRef} />
            </div>

            {showQuickReplies && !isThinking && chatMessages.length < 3 && (
              <div className="ai-interview__quick-replies">
                {QUICK_REPLIES.map((qr) => (
                  <button
                    key={qr}
                    className="ai-interview__quick-chip"
                    onClick={() => handleQuickReply(qr)}
                  >
                    {qr}
                  </button>
                ))}
              </div>
            )}

            <div className="ai-interview__chat-input-bar">
              <textarea
                ref={inputRef}
                className="ai-interview__chat-input"
                value={userInput}
                onChange={(e) => setUserInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                placeholder="Ask CodeMentor AI a question or request hints… (Enter to send)"
                rows={2}
                disabled={isThinking}
              />
              <button
                className="ai-interview__chat-send-btn"
                onClick={() => handleSendMessage()}
                disabled={isThinking || !userInput.trim()}
              >
                {isThinking ? <span className="ai-interview__spinner-sm" /> : "↑"}
              </button>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}

