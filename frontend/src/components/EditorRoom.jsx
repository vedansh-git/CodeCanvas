// ============================================================
// EditorRoom.jsx — Main room layout
// Extended with Instructor Mode (Live Coding Classroom)
// ============================================================

import React, { useState, useEffect, useRef, useCallback } from "react";
import { useSocket } from "../hooks/useSocket";
import CodeEditor    from "./CodeEditor";
import ChatPanel     from "./ChatPanel";
import UserList      from "./UserList";
import OutputPanel   from "./OutputPanel";
import StdinPanel    from "./StdinPanel";
import Terminal      from "./Terminal";
import Whiteboard    from "./Whiteboard";
import ProblemPanel  from "./ProblemPanel";
import AIInterviewPanel from "./AIInterviewPanel";
import AIPairPanel   from "./AIPairPanel";
import VoiceControl  from "./VoiceControl";
import InstructorConfirmModal from "./InstructorConfirmModal";
import InstructorAnnotations  from "./InstructorAnnotations";
import CollabCodeLogo          from "./CollabCodeLogo";
import AuthHeader              from "./AuthHeader";
import { useAuth }                 from "../context/AuthContext";
import { useVoiceChat } from "../hooks/useVoiceChat";
import { LANGUAGES } from "../utils/utils";
import { generateCodeDocPDF } from "../utils/pdfGenerator";
import "./EditorRoom.css";

const SERVER_URL = process.env.REACT_APP_SERVER_URL || "http://localhost:5000";

let _entryId = 0;
const nextId = () => ++_entryId;

export default function EditorRoom({ roomId, username, onLeave }) {
  const { socketRef, emit } = useSocket();
  const { user, token }     = useAuth();

  // Basic room state
  const [code, setCode]                   = useState("");
  const [language, setLanguage]           = useState("javascript");
  const [users, setUsers]                 = useState([]);
  const [output, setOutput]               = useState(null);
  const [chatHistory, setChatHistory]     = useState([]);
  const [isRunning, setIsRunning]         = useState(false);
  const [stdin, setStdin]                 = useState("");
  const [showChat, setShowChat]           = useState(true);
  const [showUsers, setShowUsers]         = useState(true);
  const [copied, setCopied]               = useState(false);
  const [connected, setConnected]         = useState(false);

  // Tab state: "editor" | "whiteboard" | "problems" | "interview"
  const [activeTab, setActiveTab]         = useState("editor");

  // Problems state
  const [problems, setProblems]           = useState([]);
  const [selectedProblemId, setSelectedProblemId] = useState(null);

  // Execution mode
  const [executionMode, setExecutionMode] = useState("batch");
  const [terminalEntries, setTerminalEntries] = useState([]);
  const [isTerminalRunning, setIsTerminalRunning] = useState(false);

  // AI Pair Programmer state
  const [aiPanelOpen, setAiPanelOpen]       = useState(false);
  const [aiIsLoading, setAiIsLoading]       = useState(false);
  const [aiIsTyping, setAiIsTyping]         = useState(false);
  const [aiSuggestion, setAiSuggestion]     = useState(null);
  const [aiOriginalCode, setAiOriginalCode] = useState(null);
  const [aiSelectedCode, setAiSelectedCode] = useState("");
  const aiAnimRef    = useRef({ cancelled: false });
  const mainEditorRef = useRef(null);
  const mainMonacoRef = useRef(null);

  // ── INSTRUCTOR MODE STATE ──────────────────────────────────
  const [instructorMode, setInstructorMode]           = useState(false);
  const [instructorId, setInstructorId]               = useState(null);
  const [sessionStartTime, setSessionStartTime]       = useState(null);
  const [isInstructorModalOpen, setIsInstructorModalOpen] = useState(false);
  const [isEndingModal, setIsEndingModal]             = useState(false);
  const [handRaises, setHandRaises]                   = useState([]);
  const [grantedStudents, setGrantedStudents]         = useState([]);
  const [annotations, setAnnotations]               = useState([]);
  const [isLaserActive, setIsLaserActive]             = useState(false);
  const [laserPosition, setLaserPosition]             = useState(null);
  const [spotlightSelection, setSpotlightSelection]   = useState(null);
  const [isPresentationMode, setIsPresentationMode]   = useState(false);
  const [isAnnotationMode, setIsAnnotationMode]       = useState(false);
  const [sessionTimerStr, setSessionTimerStr]         = useState("00:00:00");

  const mySocketId = socketRef.current?.id;
  const isInstructor = instructorMode && mySocketId === instructorId;
  const isStudent    = instructorMode && mySocketId !== instructorId;
  const hasEditPermission = !instructorMode || isInstructor || grantedStudents.includes(mySocketId);
  const myHandRaised = handRaises.some((h) => h.socketId === mySocketId);

  const [isDockCollapsed, setIsDockCollapsed] = useState(false);

  // ── Voice Chat ─────────────────────────────────────────────
  const {
    isConnected: isVoiceConnected,
    isMuted: isVoiceMuted,
    isDeafened: isVoiceDeafened,
    voiceStates,
    joinVoice,
    leaveVoice,
    toggleMute: toggleVoiceMute,
    toggleDeafen: toggleVoiceDeafen,
  } = useVoiceChat(socketRef, roomId, users);

  const activeVoiceCount = Object.values(voiceStates).filter((v) => v?.isJoined).length;
  const suppressEmit = useRef(false);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // ── Session Timer Tick ─────────────────────────────────────
  useEffect(() => {
    if (!instructorMode || !sessionStartTime) {
      setSessionTimerStr("00:00:00");
      return;
    }
    const interval = setInterval(() => {
      const elapsedMs = Date.now() - sessionStartTime;
      const totalSec  = Math.floor(elapsedMs / 1000);
      const hrs  = String(Math.floor(totalSec / 3600)).padStart(2, "0");
      const mins = String(Math.floor((totalSec % 3600) / 60)).padStart(2, "0");
      const secs = String(totalSec % 60).padStart(2, "0");
      setSessionTimerStr(`${hrs}:${mins}:${secs}`);
    }, 1000);

    return () => clearInterval(interval);
  }, [instructorMode, sessionStartTime]);

  // ── Alt Key listener for Laser Pointer ─────────────────────
  useEffect(() => {
    if (!isInstructor) return;
    const handleKeyDown = (e) => {
      if (e.key === "Alt") setIsLaserActive(true);
    };
    const handleKeyUp = (e) => {
      if (e.key === "Alt") {
        setIsLaserActive(false);
        emit("instructor:laser-move", { roomId, position: null, active: false });
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, [isInstructor, emit, roomId]);

  // ── Laser Pointer Mouse Tracking (Container-relative for 100% precision) ──
  const handleMouseMoveForLaser = useCallback((e) => {
    if (!isInstructor || !isLaserActive) return;
    const editorWrap = document.querySelector(".room__editor-wrap") || document.querySelector(".code-editor");
    if (editorWrap) {
      const rect = editorWrap.getBoundingClientRect();
      const relX = e.clientX - rect.left;
      const relY = e.clientY - rect.top;
      emit("instructor:laser-move", {
        roomId,
        position: { x: relX, y: relY },
        active: true,
      });
    }
  }, [isInstructor, isLaserActive, emit, roomId]);

  // Join Room
  useEffect(() => {
    const socket = socketRef.current;
    if (!socket) return;

    const payload = { roomId, username, userId: user?.id };

    if (socket.connected) {
      setConnected(true);
      emit("join-room", payload);
    }

    socket.on("disconnect", () => setConnected(false));
    socket.on("connect", () => {
      setConnected(true);
      emit("join-room", payload);
    });

    return () => {
      socket.off("disconnect");
      socket.off("connect");
    };
  }, [roomId, username, user, emit, socketRef]);

  // ── Socket Event Listeners ─────────────────────────────────
  useEffect(() => {
    const socket = socketRef.current;
    if (!socket) return;

    socket.on("room-joined", ({
      code: c,
      language: l,
      users: u,
      chatHistory: h,
      selectedProblemId: pid,
      instructorMode: imode,
      instructorId: iid,
      sessionStartTime: stime,
      handRaises: hr,
      grantedStudents: gs,
      annotations: ann,
    }) => {
      suppressEmit.current = true;
      setCode(c);
      setLanguage(l);
      setUsers(u);
      setChatHistory(h || []);
      if (pid) setSelectedProblemId(pid);
      if (imode) {
        setInstructorMode(true);
        setInstructorId(iid);
        setSessionStartTime(stime);
        setHandRaises(hr || []);
        setGrantedStudents(gs || []);
        setAnnotations(ann || []);
      }
      suppressEmit.current = false;
    });

    socket.on("code-update", ({ code: c }) => {
      suppressEmit.current = true;
      setCode(c);
      suppressEmit.current = false;
    });

    socket.on("language-update", ({ language: l }) => setLanguage(l));
    socket.on("user-joined", ({ users: u }) => setUsers(u));
    socket.on("user-left", ({ users: u }) => setUsers(u));
    socket.on("chat-message", (msg) => setChatHistory((prev) => [...prev, msg]));

    socket.on("problem-selected", ({ problemId }) => {
      setSelectedProblemId(problemId);
      setActiveTab("problems");
    });

    // ── INSTRUCTOR MODE LISTENERS ───────────────────────────
    socket.on("instructor:started", ({ instructorId: iid, sessionStartTime: stime, users: u }) => {
      setInstructorMode(true);
      setInstructorId(iid);
      setSessionStartTime(stime);
      setUsers(u);
    });

    socket.on("instructor:ended", ({ users: u }) => {
      setInstructorMode(false);
      setInstructorId(null);
      setSessionStartTime(null);
      setHandRaises([]);
      setGrantedStudents([]);
      setAnnotations([]);
      setIsPresentationMode(false);
      setSpotlightSelection(null);
      setLaserPosition(null);
      setUsers(u);
    });

    socket.on("instructor:scrolled", ({ top, left }) => {
      if (mainEditorRef.current) {
        mainEditorRef.current.setScrollTop(top);
        mainEditorRef.current.setScrollLeft(left);
      }
    });

    socket.on("instructor:tab-changed", ({ tab }) => {
      setActiveTab(tab);
    });

    socket.on("instructor:laser-update", ({ position, active }) => {
      setLaserPosition(active ? { ...position, active: true } : null);
    });

    socket.on("instructor:spotlight-update", ({ selection }) => {
      setSpotlightSelection(selection);
    });

    socket.on("instructor:annotation-update", ({ annotations: ann }) => {
      setAnnotations(ann || []);
    });

    socket.on("instructor:annotation-cleared", () => {
      setAnnotations([]);
    });

    socket.on("raise-hand-update", ({ handRaises: hr, users: u }) => {
      setHandRaises(hr || []);
      setUsers(u);
    });

    socket.on("permission-update", ({ studentSocketId, hasPermission, users: u, handRaises: hr }) => {
      setUsers(u);
      if (hr) setHandRaises(hr);
      setGrantedStudents((prev) =>
        hasPermission
          ? [...prev, studentSocketId]
          : prev.filter((id) => id !== studentSocketId)
      );
    });

    socket.on("presentation-mode-update", ({ active }) => {
      setIsPresentationMode(active);
    });

    // Terminal events
    socket.on("terminal:started", ({ language: lang }) => {
      setIsTerminalRunning(true);
      setTerminalEntries([{ id: nextId(), type: "system", text: `▶ ${lang} process started` }]);
    });
    socket.on("terminal:stdout", ({ data }) => {
      setTerminalEntries((prev) => [...prev, { id: nextId(), type: "stdout", text: data }]);
    });
    socket.on("terminal:stderr", ({ data }) => {
      setTerminalEntries((prev) => [...prev, { id: nextId(), type: "stderr", text: data }]);
    });
    socket.on("terminal:exit", ({ exitCode, description, time }) => {
      setIsTerminalRunning(false);
      setTerminalEntries((prev) => [
        ...prev,
        { id: nextId(), type: "system", text: `■ Process exited (code ${exitCode})${time ? ` ${time}s` : ""}` },
      ]);
    });

    return () => {
      socket.off("room-joined");
      socket.off("code-update");
      socket.off("language-update");
      socket.off("user-joined");
      socket.off("user-left");
      socket.off("chat-message");
      socket.off("problem-selected");
      socket.off("instructor:started");
      socket.off("instructor:ended");
      socket.off("instructor:scrolled");
      socket.off("instructor:tab-changed");
      socket.off("instructor:laser-update");
      socket.off("instructor:spotlight-update");
      socket.off("instructor:annotation-update");
      socket.off("instructor:annotation-cleared");
      socket.off("raise-hand-update");
      socket.off("permission-update");
      socket.off("presentation-mode-update");
      socket.off("terminal:started");
      socket.off("terminal:stdout");
      socket.off("terminal:stderr");
      socket.off("terminal:exit");
    };
  }, [socketRef]);

  // Load problems on mount
  useEffect(() => {
    fetch(`${SERVER_URL}/api/problems`)
      .then((res) => res.json())
      .then((data) => setProblems(data))
      .catch((err) => console.error("[Problems] Load error:", err));
  }, []);

  // Handlers
  const handleCodeChange = useCallback((newCode) => {
    setCode(newCode);
    if (!suppressEmit.current) {
      emit("code-change", { roomId, code: newCode });
    }
  }, [emit, roomId]);

  const handleLanguageChange = (e) => {
    if (!hasEditPermission) return;
    const newLang = e.target.value;
    setLanguage(newLang);
    emit("language-change", { roomId, language: newLang });
  };

  const handleTabSwitch = (tab) => {
    setActiveTab(tab);
    if (isInstructor) {
      emit("instructor:sync-tab", { roomId, tab });
    }
  };

  const handleCopyId = () => {
    navigator.clipboard.writeText(roomId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // ── INSTRUCTOR MODE HANDLERS ─────────────────────────────────
  const handleConfirmInstructorModal = () => {
    setIsInstructorModalOpen(false);
    if (isEndingModal) {
      emit("instructor:end", { roomId });
      setIsEndingModal(false);
    } else {
      emit("instructor:start", { roomId });
    }
  };

  const handleRaiseHandToggle = () => {
    if (myHandRaised) {
      emit("student:lower-hand", { roomId });
    } else {
      emit("student:raise-hand", { roomId });
    }
  };

  const handleGrantPermission = (studentSocketId) => {
    emit("instructor:grant-permission", { roomId, studentSocketId });
  };

  const handleRevokePermission = (studentSocketId) => {
    emit("instructor:revoke-permission", { roomId, studentSocketId });
  };

  const handleDismissHand = (studentSocketId) => {
    emit("student:lower-hand", { roomId, socketId: studentSocketId });
  };

  const handleAddAnnotation = (annotation) => {
    emit("instructor:annotation-add", { roomId, annotation });
  };

  const handleClearAnnotations = () => {
    emit("instructor:annotation-clear", { roomId });
  };

  const handleTogglePresentationMode = () => {
    const nextState = !isPresentationMode;
    setIsPresentationMode(nextState);
    emit("instructor:presentation-mode", { roomId, active: nextState });
  };

  const handleScrollChange = useCallback(({ top, left }) => {
    if (isInstructor) {
      emit("instructor:sync-scroll", { roomId, top, left });
    }
  }, [isInstructor, emit, roomId]);

  const handleSpotlightSelect = useCallback((selection) => {
    if (isInstructor) {
      emit("instructor:spotlight-select", { roomId, selection });
    }
  }, [isInstructor, emit, roomId]);

  // AI Pair handlers & shortcuts
  const handleEditorMount = useCallback((editor, monaco) => {
    mainEditorRef.current = editor;
    mainMonacoRef.current = monaco;
  }, []);

  const getSelectedCode = useCallback(() => {
    const editor = mainEditorRef.current;
    if (!editor) return "";
    const selection = editor.getSelection();
    const model     = editor.getModel();
    if (!selection || !model) return "";
    return model.getValueInRange(selection) || "";
  }, []);

  const animateAiTyping = useCallback(async (targetCode, animCtrl) => {
    const len       = targetCode.length;
    const TOTAL_MS  = Math.min(4000, Math.max(1200, len * 1.5));
    const NUM_STEPS = 70;
    const STEP      = Math.max(1, Math.floor(len / NUM_STEPS));
    const DELAY     = Math.floor(TOTAL_MS / NUM_STEPS);

    for (let i = 0; i <= len; i += STEP) {
      if (animCtrl.cancelled) return;
      const partial = targetCode.slice(0, i);
      setCode(partial);
      if (i % (STEP * 3) === 0 || i >= len) {
        emit("code-change", { roomId, code: partial });
      }
      if (i < len) await sleep(DELAY);
    }
    if (!animCtrl.cancelled) {
      setCode(targetCode);
      emit("code-change", { roomId, code: targetCode });
    }
  }, [emit, roomId]);

  const handleAiAction = useCallback(async (action, targetLanguage) => {
    if (!hasEditPermission || aiIsTyping || aiIsLoading) return;
    const selectedCode = getSelectedCode();
    const currentCode  = code;
    setAiSelectedCode(selectedCode);
    setAiOriginalCode(currentCode);
    setAiSuggestion(null);
    setAiIsLoading(true);

    const animCtrl = { cancelled: false };
    aiAnimRef.current = animCtrl;

    try {
      const res = await fetch(`${SERVER_URL}/api/ai-pair`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, code: currentCode, selectedCode: selectedCode || undefined, language, targetLanguage }),
      });
      const data = await res.json();
      if (animCtrl.cancelled) return;
      setAiIsLoading(false);
      setAiIsTyping(true);
      await animateAiTyping(data.result, animCtrl);
      if (animCtrl.cancelled) return;

      setAiSuggestion({ explanation: data.explanation, source: data.source });
    } catch (err) {
      console.error("[AI Pair Error]:", err);
      setCode(currentCode);
    } finally {
      setAiIsLoading(false);
      if (!animCtrl.cancelled) setAiIsTyping(false);
    }
  }, [hasEditPermission, aiIsTyping, aiIsLoading, code, language, getSelectedCode, animateAiTyping]);

  const handleAiAccept = useCallback(() => { setAiSuggestion(null); setAiOriginalCode(null); }, []);
  const handleAiReject = useCallback(() => { if (aiOriginalCode !== null) setCode(aiOriginalCode); setAiSuggestion(null); }, [aiOriginalCode]);

  const aiPdfDataRef = useRef(null);
  const handleDownloadPDF = useCallback(() => {
    if (aiPdfDataRef.current) generateCodeDocPDF(aiPdfDataRef.current);
  }, []);

  const handleRunCode = async () => {
    if (!hasEditPermission) return;
    setIsRunning(true);
    setOutput(null);
    try {
      const headers = { "Content-Type": "application/json" };
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }

      const res = await fetch(`${SERVER_URL}/api/execute`, {
        method: "POST",
        headers,
        body: JSON.stringify({ code, languageId: language, stdin, roomId }),
      });
      const data = await res.json();
      setOutput(data);
    } catch (err) { setOutput({ error: "Failed to reach server" }); }
    finally { setIsRunning(false); }
  };

  const handleTerminalStart = useCallback(() => {
    if (!hasEditPermission || isTerminalRunning) return;
    setTerminalEntries([]);
    emit("terminal:start", { code, language, roomId });
  }, [hasEditPermission, isTerminalRunning, emit, code, language, roomId]);

  const handleTerminalInput = useCallback((input) => {
    if (!hasEditPermission) return;
    emit("terminal:stdin", { input });
  }, [hasEditPermission, emit]);

  const handleTerminalStop = useCallback(() => {
    if (!hasEditPermission) return;
    emit("terminal:stop");
  }, [hasEditPermission, emit]);

  return (
    <div
      className={`room ${instructorMode ? "room--instructor-active" : ""} ${isPresentationMode ? "room--presentation" : ""}`}
      onMouseMove={handleMouseMoveForLaser}
    >
      {/* Confirmation Dialog */}
      <InstructorConfirmModal
        isOpen={isInstructorModalOpen}
        isEnding={isEndingModal}
        onConfirm={handleConfirmInstructorModal}
        onCancel={() => setIsInstructorModalOpen(false)}
      />

      {/* Header — 3 Distinct Separated Sections (No Scrollbar) */}
      <header className={`room__header ${instructorMode ? "room__header--instructor" : ""}`}>
        {/* SECTION 1: LEFT — Classroom Branding & Session Status */}
        <div className="room__header-left">
          <span className="room__logo">
            <CollabCodeLogo size={28} />
            <span>{instructorMode ? "CodeCanvas Classroom" : "CodeCanvas"}</span>
          </span>
          
          <div className="room__id-badge" onClick={handleCopyId} title="Click to copy Room ID">
            <span className="mono">{roomId}</span>
            {copied && <span className="room__copy-hint">✓ Copied!</span>}
          </div>

          {/* Normal Mode Live Status Indicator */}
          {!instructorMode && (
            <div className={`room__status ${connected ? "connected" : "disconnected"}`}>
              <span className="room__status-dot" />
              {connected ? "Live" : "Reconnecting…"}
            </div>
          )}

          {/* Instructor Session Timer */}
          {instructorMode && (
            <div className="room__instructor-timer" title="Live Classroom Duration">
              <span className="room__instructor-pulse" />
              <span>Session {sessionTimerStr}</span>
            </div>
          )}
        </div>

        {/* SECTION 2: CENTER — Instructor Dashboard */}
        <div className="room__header-center">
          {activeTab === "editor" && (
            <div className="room__dashboard-group">
              <select
                className="room__lang-select"
                value={language}
                onChange={handleLanguageChange}
                disabled={!hasEditPermission}
              >
                {LANGUAGES.map((l) => (
                  <option key={l.id} value={l.id}>{l.label}</option>
                ))}
              </select>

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
          )}
        </div>

        {/* SECTION 3: RIGHT — Action Controls */}
        <div className="room__header-right">
          {activeTab === "editor" && (
            <button
              className={`room__ai-pair-btn ${aiPanelOpen ? "active" : ""}`}
              onClick={() => setAiPanelOpen((v) => !v)}
              disabled={!hasEditPermission}
            >
              ✨ AI Pair
            </button>
          )}

          {/* Voice Controls */}
          <VoiceControl
            isConnected={isVoiceConnected}
            isMuted={isVoiceMuted}
            isDeafened={isVoiceDeafened}
            activeCount={activeVoiceCount}
            onJoin={joinVoice}
            onLeave={leaveVoice}
            onToggleMute={toggleVoiceMute}
            onToggleDeafen={toggleVoiceDeafen}
          />

          {/* ── INSTRUCTOR MODE PRIMARY ACTION BUTTON ── */}
          {!instructorMode ? (
            <button
              className="room__instructor-btn"
              onClick={() => { setIsEndingModal(false); setIsInstructorModalOpen(true); }}
              title="Start Live Classroom Instructor Mode"
            >
              🎓 Instructor Mode
            </button>
          ) : isInstructor ? (
            <button
              className="room__instructor-btn room__instructor-btn--end"
              onClick={() => { setIsEndingModal(true); setIsInstructorModalOpen(true); }}
              title="End Live Classroom Session"
            >
              🛑 End Live Class
            </button>
          ) : (
            /* Student Raise Hand Button */
            <button
              className={`room__raise-hand-btn ${myHandRaised ? "active" : ""}`}
              onClick={handleRaiseHandToggle}
              title={myHandRaised ? "Click to lower your hand" : "Click to ask for edit permission"}
            >
              {myHandRaised ? "🖐️ Hand Raised" : "🙋 Raise Hand"}
            </button>
          )}

          {/* Sidebar Toggles */}
          {!isPresentationMode && activeTab !== "interview" && (
            <>
              <button className={`room__icon-btn ${showUsers ? "active" : ""}`} onClick={() => setShowUsers((v) => !v)}>
                👥
              </button>
              <button className={`room__icon-btn ${showChat ? "active" : ""}`} onClick={() => setShowChat((v) => !v)}>
                💬
              </button>
            </>
          )}

          <AuthHeader />

          <button className="room__leave-btn" onClick={onLeave}>Leave</button>
        </div>
      </header>

      {/* Tabs */}
      <div className="room__tabs">
        <button className={`room__tab ${activeTab === "editor" ? "active" : ""}`} onClick={() => handleTabSwitch("editor")}>
          💻 Code Editor
        </button>
        <button className={`room__tab ${activeTab === "whiteboard" ? "active" : ""}`} onClick={() => handleTabSwitch("whiteboard")}>
          🎨 Whiteboard
        </button>
        <button className={`room__tab ${activeTab === "problems" ? "active" : ""}`} onClick={() => handleTabSwitch("problems")}>
          📋 Problems
        </button>
        <button className={`room__tab ${activeTab === "interview" ? "active" : ""}`} onClick={() => handleTabSwitch("interview")}>
          🤖 AI Interviewer
        </button>
      </div>

      {/* Body */}
      <div className="room__body">
        {showUsers && !isPresentationMode && activeTab !== "interview" && (
          <aside className="room__sidebar">
            <UserList
              users={users}
              currentSocketId={mySocketId}
              voiceStates={voiceStates}
              aiIsTyping={aiIsTyping}
              isInstructor={isInstructor}
              instructorMode={instructorMode}
              handRaises={handRaises}
              onGrantPermission={handleGrantPermission}
              onRevokePermission={handleRevokePermission}
              onDismissHand={handleDismissHand}
            />
          </aside>
        )}

        <main className="room__main">
          {activeTab === "editor" && (
            <div className="room__editor-col">
              {/* Floating Instructor Tools Dock (Laser, Annotate, Presentation) */}
              {isInstructor && (
                isDockCollapsed ? (
                  /* Collapsed state: 3-line hamburger button to show dock */
                  <button
                    className="room__instructor-dock-toggle-btn"
                    onClick={() => setIsDockCollapsed(false)}
                    title="Show Instructor Tools (Laser, Annotate, Presentation)"
                  >
                    <span className="hamburger-line" />
                    <span className="hamburger-line" />
                    <span className="hamburger-line" />
                  </button>
                ) : (
                  /* Expanded state: full dock + cross button to hide */
                  <div className="room__instructor-floating-dock">
                    <button
                      className={`room__instructor-dock-btn ${isLaserActive ? "active" : ""}`}
                      onClick={() => setIsLaserActive((v) => !v)}
                      title="Laser Pointer (Hold Alt key)"
                    >
                      🔦 Laser
                    </button>
                    <button
                      className={`room__instructor-dock-btn ${isAnnotationMode ? "active" : ""}`}
                      onClick={() => setIsAnnotationMode((v) => !v)}
                      title="Draw Annotations on Code"
                    >
                      ✏️ Annotate
                    </button>
                    <button
                      className={`room__instructor-dock-btn ${isPresentationMode ? "active" : ""}`}
                      onClick={handleTogglePresentationMode}
                      title="Toggle Clean Presentation View"
                    >
                      🖥️ Presentation
                    </button>

                    {/* Small cross (✕) button to hide floating dock */}
                    <button
                      className="room__instructor-dock-close-btn"
                      onClick={() => setIsDockCollapsed(true)}
                      title="Hide Instructor Tools"
                    >
                      ✕
                    </button>
                  </div>
                )
              )}

              {/* Live Drawing Layer */}
              <InstructorAnnotations
                isInstructor={isInstructor}
                annotations={annotations}
                onAddAnnotation={handleAddAnnotation}
                onClearAnnotations={handleClearAnnotations}
                enabled={isAnnotationMode}
              />

              <div className="room__ai-pair-overlay">
                <AIPairPanel
                  isOpen={aiPanelOpen}
                  onClose={() => setAiPanelOpen(false)}
                  onAction={handleAiAction}
                  isLoading={aiIsLoading}
                  isTyping={aiIsTyping}
                  suggestion={aiSuggestion}
                  onAccept={handleAiAccept}
                  onReject={handleAiReject}
                  onDownloadPDF={handleDownloadPDF}
                  selectedCode={aiSelectedCode}
                  language={language}
                />
              </div>

              <div className="room__editor-wrap">
                <CodeEditor
                  code={code}
                  language={language}
                  onChange={handleCodeChange}
                  socketRef={socketRef}
                  roomId={roomId}
                  username={username}
                  users={users}
                  onEditorMount={handleEditorMount}
                  readOnly={!hasEditPermission}
                  isInstructor={isInstructor}
                  isStudent={isStudent}
                  laserPosition={laserPosition}
                  spotlightSelection={spotlightSelection}
                  isPresentationMode={isPresentationMode}
                  onScrollChange={handleScrollChange}
                  onSpotlightSelect={handleSpotlightSelect}
                />
              </div>

              {executionMode === "batch" && <StdinPanel stdin={stdin} onChange={setStdin} />}
              {executionMode === "batch" && output && <OutputPanel output={output} onClose={() => setOutput(null)} />}
              {executionMode === "interactive" && (
                <Terminal entries={terminalEntries} isRunning={isTerminalRunning} onInput={handleTerminalInput} onStop={handleTerminalStop} language={language} />
              )}
            </div>
          )}

          {activeTab === "whiteboard" && <Whiteboard socketRef={socketRef} roomId={roomId} readOnly={!hasEditPermission} />}
          {activeTab === "problems" && (
            <ProblemPanel
              problems={problems}
              selectedProblemId={selectedProblemId}
              onSelectProblem={(pid) => emit("problem-select", { roomId, problemId: pid })}
              onLoadStarter={(starter) => {
                handleCodeChange(starter);
                setActiveTab("editor");
              }}
              currentLanguage={language}
            />
          )}
          {activeTab === "interview" && (
            <AIInterviewPanel
              code={code}
              language={language}
              onChange={handleCodeChange}
              onLanguageChange={handleLanguageChange}
              socketRef={socketRef}
              roomId={roomId}
              username={username}
              users={users}
              hasEditPermission={hasEditPermission}
              onEditorMount={handleEditorMount}
              handleRunCode={handleRunCode}
              isRunning={isRunning}
              output={output}
              setOutput={setOutput}
              stdin={stdin}
              setStdin={setStdin}
              executionMode={executionMode}
              setExecutionMode={setExecutionMode}
              terminalEntries={terminalEntries}
              isTerminalRunning={isTerminalRunning}
              handleTerminalStart={handleTerminalStart}
              handleTerminalInput={handleTerminalInput}
              handleTerminalStop={handleTerminalStop}
              onLoadStarter={(starter) => handleCodeChange(starter)}
            />
          )}
        </main>

        {showChat && !isPresentationMode && activeTab !== "interview" && (
          <aside className="room__chat-col">
            <ChatPanel
              socketRef={socketRef}
              roomId={roomId}
              username={username}
              socketId={mySocketId}
              messages={chatHistory}
              chatHistory={chatHistory}
            />
          </aside>
        )}
      </div>
    </div>
  );
}