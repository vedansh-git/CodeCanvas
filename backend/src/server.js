// ============================================================
// server.js — Express + Socket.IO server
//
// ARCHITECTURE
// ─────────────────────────────────────────────────────────────
// Execution is managed exclusively through ExecutionManager.
// Socket handlers must NEVER touch ChildProcess objects directly.
//
// Current transports:
//   REST  /api/execute → batch execution (stateless, no session)
//   WS    (future)     → interactive execution via ExecutionManager
//
// ExecutionManager is instantiated once here as a module-level
// singleton and passed down to wherever it is needed.
// ============================================================

require("dotenv").config();
const express = require("express");
const http    = require("http");
const { Server } = require("socket.io");
const cors    = require("cors");

const { ExecutionService }  = require("./ExecutionService");
const { ExecutionManager }  = require("./executionManager");
const { roomManager }       = require("./roomManager");
const { PROBLEMS }          = require("./problems");
const connectDB             = require("./config/database");

const authRoutes            = require("./routes/authRoutes");
const roomRoutes            = require("./routes/roomRoutes");
const { optionalAuth }      = require("./middleware/authMiddleware");
const Submission            = require("./models/Submission");

const app        = express();
const httpServer = http.createServer(app);

const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:3000";
app.use(cors({ origin: CLIENT_URL }));
app.use(express.json());

// ── Auth & Database API Routes ──────────────────────────────
app.use("/api/auth", authRoutes);
app.use("/api/rooms", roomRoutes);

const io = new Server(httpServer, {
  cors: { origin: CLIENT_URL, methods: ["GET", "POST"] },
});

// ── ExecutionManager singleton ────────────────────────────────
// One instance for the entire server lifetime.
// All socket handlers that need to start, query, or stop an
// execution must call methods on this object — never on a raw
// ChildProcess.
const executionManager = new ExecutionManager();

// ── ExecutionService  ─────────────────────────────────────────
// Application-level façade injected with the manager above.
// Both REST and future socket execution flow through this service.
// Batch mode: executionService.runBatch(code, lang, stdin)
// Interactive: executionService.run({ ..., mode: "interactive", socketId })
const executionService = new ExecutionService(executionManager);

// ── REST API ──────────────────────────────────────────────────

// Health check — now includes active execution stats so ops can
// see live process counts without looking at server logs.
app.get("/health", (req, res) => {
  res.json({
    status:     "ok",
    rooms:      roomManager.getRoomCount(),
    executions: executionManager.getStats(),   // NEW: live execution snapshot
  });
});

// Return all problems (used on initial load)
app.get("/api/problems", (req, res) => {
  res.json(PROBLEMS);
});

// ── Batch code execution endpoint ────────────────────────────
// Behaviour is IDENTICAL to before.
// Route: POST /api/execute  body: { code, languageId, stdin }
//
// Now routes through ExecutionService.runBatch() which delegates to
// BatchExecutor → buildExecution() — exactly the same code path.
// No ExecutionManager session is created because REST requests are
// stateless: they have no socket id to key a session on.
app.post("/api/execute", optionalAuth, async (req, res) => {
  const { code, languageId, stdin, roomId } = req.body;
  if (!code || !languageId) {
    return res.status(400).json({ error: "code and languageId are required" });
  }
  try {
    const startTime = Date.now();
    const result = await executionService.runBatch(code, languageId, stdin || "");
    const executionTime = `${Date.now() - startTime}ms`;

    // Persist code submission to MongoDB
    Submission.create({
      userId: req.user ? req.user._id : null,
      userName: req.user ? req.user.name : "Guest",
      roomId: roomId || "",
      language: languageId,
      code,
      status: result.stderr ? "Runtime Error" : (result.compile_output ? "Compile Error" : "Executed"),
      output: (result.stdout || result.stderr || result.compile_output || "").slice(0, 1000),
      executionTime: result.time ? `${result.time * 1000}ms` : executionTime,
    }).catch((err) => console.error("[MongoDB Error] Failed to save submission:", err.message));

    res.json(result);
  } catch (err) {
    console.error("Execution error:", err.message);
    res.status(500).json({ error: "Code execution failed", details: err.message });
  }
});

// ── AI Pair Programmer REST API ─────────────────────────────
const aiPair = require("./aiPair");

// Generate AI code edit (complete, fix, optimize, explain, etc.)
app.post("/api/ai-pair", async (req, res) => {
  const { action, code, selectedCode, language, targetLanguage } = req.body || {};
  if (!action || !code) {
    return res.status(400).json({ error: "action and code are required" });
  }
  try {
    const result = await aiPair.generate({ action, code, selectedCode, language, targetLanguage });
    res.json(result);
  } catch (err) {
    console.error("[AI Pair Error]:", err.message);
    res.status(500).json({ error: "AI pair programming failed", details: err.message });
  }
});

// ── Dedicated Code Explain endpoint (uses @google/genai SDK) ──
// POST /api/ai/explain  { language, code }
// Returns { explanation: string, source: "gemini"|"offline" }
// The API key is NEVER sent to the frontend.
const geminiService = require("./geminiService");

app.post("/api/ai/explain", async (req, res) => {
  const { language, code } = req.body || {};

  if (!code || !language) {
    return res.status(400).json({ error: "language and code are required" });
  }

  // Truncate very large files to avoid token limits (keep first 300 lines)
  const truncated = code.split("\n").slice(0, 300).join("\n");

  try {
    const result = await geminiService.explainCode(truncated, language);
    // result = { explanation: string, source: "gemini"|"offline" }
    res.json(result);
  } catch (err) {
    console.error("[Explain Error]:", err.message);
    // Graceful degradation — never expose the API key or internal errors
    res.status(200).json({
      explanation: "Unable to generate explanation right now. Please try again later.",
      source: "offline",
    });
  }
});

// ── Dedicated PDF Documentation Analysis Endpoint ────────────
// POST /api/ai/doc-analysis { language, code }
// Returns { summary, timeComplexity, spaceComplexity, improvements, source }
app.post("/api/ai/doc-analysis", async (req, res) => {
  const { language, code } = req.body || {};

  if (!code || !language) {
    return res.status(400).json({ error: "language and code are required" });
  }

  const truncated = code.split("\n").slice(0, 400).join("\n");

  try {
    const result = await geminiService.generateDocAnalysis(truncated, language);
    res.json(result);
  } catch (err) {
    console.error("[Doc Analysis Error]:", err.message);
    res.status(200).json({
      summary: `Code analysis for ${language} source file.`,
      timeComplexity: "O(N) - Linear complexity",
      spaceComplexity: "O(1) - Constant auxiliary space",
      improvements: ["Review input boundary conditions", "Add type annotations and comments"],
      source: "offline"
    });
  }
});

// ── AI Interview Mode REST API ───────────────────────────────
const aiInterviewer = require("./aiInterviewer");

// Start a new AI interview session (returns question with companies & source)
app.post("/api/interview/start", (req, res) => {
  const { difficulty } = req.body || {};
  const question = aiInterviewer.getRandomQuestion(difficulty || "Any");
  res.json(question);
});

// Chat with AI Interviewer (hints, questions, approach discussion)
app.post("/api/interview/chat", async (req, res) => {
  const { questionId, userMessage, code, language, history } = req.body || {};
  try {
    const response = await aiInterviewer.handleChat({
      questionId,
      userMessage,
      code,
      language,
      history,
    });
    res.json(response);
  } catch (err) {
    console.error("[AI Chat Error]:", err.message);
    res.status(500).json({ error: "AI response failed" });
  }
});

// Evaluate placement interview submission (scores, TC/SC vs optimal, feedback)
app.post("/api/interview/evaluate", async (req, res) => {
  const { questionId, code, language, chatHistory, timeSpentSeconds } = req.body || {};
  try {
    const evaluation = await aiInterviewer.evaluateInterview({
      questionId,
      code,
      language,
      chatHistory,
      timeSpentSeconds,
    });
    res.json(evaluation);
  } catch (err) {
    console.error("[AI Evaluation Error]:", err.message);
    res.status(500).json({ error: "Interview evaluation failed" });
  }
});

// ── Socket.IO ─────────────────────────────────────────────────
io.on("connection", (socket) => {
  console.log(`[+] Socket connected: ${socket.id}`);

  // ── JOIN ROOM ─────────────────────────────────────────────
  socket.on("join-room", ({ roomId, username, userId }) => {
    if (!roomId || !username) return;

    const prevRoom = roomManager.getUserRoom(socket.id);
    if (prevRoom) {
      socket.leave(prevRoom);
      roomManager.removeUser(prevRoom, socket.id);
      io.to(prevRoom).emit("user-left", {
        userId: socket.id,
        users:  roomManager.getUsers(prevRoom),
      });
    }

    socket.join(roomId);
    roomManager.addUser(roomId, socket.id, username, userId);
    const roomState = roomManager.getRoomState(roomId);

    // Send full room state including selected problem & instructor state
    socket.emit("room-joined", {
      roomId,
      code:              roomState.code,
      language:          roomState.language,
      users:             roomManager.getUsers(roomId),
      chatHistory:       roomState.chatHistory,
      selectedProblemId: roomState.selectedProblemId || null,
      instructorMode:    roomState.instructorMode,
      instructorId:      roomState.instructorId,
      sessionStartTime:  roomState.sessionStartTime,
      handRaises:        roomState.handRaises,
      grantedStudents:   roomState.grantedStudents,
      annotations:       roomState.annotations,
      instructorState:   roomState.instructorState,
    });

    socket.to(roomId).emit("user-joined", {
      userId: socket.id,
      username,
      users: roomManager.getUsers(roomId),
    });

    console.log(`[R] ${username} joined room: ${roomId}`);
  });

  // ── CODE CHANGE ───────────────────────────────────────────
  socket.on("code-change", ({ roomId, code }) => {
    if (!roomManager.canEdit(roomId, socket.id)) return;
    roomManager.updateCode(roomId, code);
    socket.to(roomId).emit("code-update", { code });
  });

  // ── LANGUAGE CHANGE ───────────────────────────────────────
  socket.on("language-change", ({ roomId, language }) => {
    if (!roomManager.canEdit(roomId, socket.id)) return;
    roomManager.updateLanguage(roomId, language);
    socket.to(roomId).emit("language-update", { language });
  });

  // ── CURSOR ────────────────────────────────────────────────
  socket.on("cursor-move", ({ roomId, cursor, selection }) => {
    const user = roomManager.getUser(roomId, socket.id);
    if (user) {
      socket.to(roomId).emit("cursor-update", {
        userId:   socket.id,
        username: user.username,
        cursor,
        selection,
      });
    }
  });

  // ── CHAT ──────────────────────────────────────────────────
  socket.on("chat-message", ({ roomId, message }) => {
    const user = roomManager.getUser(roomId, socket.id);
    if (!user || !message?.trim()) return;
    const chatEntry = {
      id:        Date.now(),
      userId:    user.userId || socket.id,
      username:  user.username,
      sender:    user.username,
      message:   message.trim(),
      text:      message.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    roomManager.addChatMessage(roomId, chatEntry);
    io.to(roomId).emit("chat-message", chatEntry);
  });

  // ── WHITEBOARD: draw event ────────────────────────────────
  socket.on("whiteboard-draw", ({ roomId, drawData }) => {
    if (!roomManager.canEdit(roomId, socket.id)) return;
    socket.to(roomId).emit("whiteboard-draw", { drawData });
  });

  // ── WHITEBOARD: clear canvas ──────────────────────────────
  socket.on("whiteboard-clear", ({ roomId }) => {
    if (!roomManager.canEdit(roomId, socket.id)) return;
    io.to(roomId).emit("whiteboard-clear");
  });

  // ── INSTRUCTOR MODE WEBSOCKET EVENTS ──────────────────────
  socket.on("instructor:start", ({ roomId }) => {
    const state = roomManager.startInstructorMode(roomId, socket.id);
    io.to(roomId).emit("instructor:started", {
      instructorId: socket.id,
      sessionStartTime: state.sessionStartTime,
      users: roomManager.getUsers(roomId),
    });
  });

  socket.on("instructor:end", ({ roomId }) => {
    roomManager.endInstructorMode(roomId);
    io.to(roomId).emit("instructor:ended", {
      users: roomManager.getUsers(roomId),
    });
  });

  socket.on("instructor:sync-scroll", ({ roomId, top, left }) => {
    roomManager.updateInstructorState(roomId, { scroll: { top, left } });
    socket.to(roomId).emit("instructor:scrolled", { top, left });
  });

  socket.on("instructor:sync-tab", ({ roomId, tab }) => {
    roomManager.updateInstructorState(roomId, { activeTab: tab });
    socket.to(roomId).emit("instructor:tab-changed", { tab });
  });

  socket.on("instructor:laser-move", ({ roomId, position, active }) => {
    socket.to(roomId).emit("instructor:laser-update", { position, active });
  });

  socket.on("instructor:spotlight-select", ({ roomId, selection }) => {
    socket.to(roomId).emit("instructor:spotlight-update", { selection });
  });

  socket.on("instructor:annotation-add", ({ roomId, annotation }) => {
    const annotations = roomManager.addAnnotation(roomId, annotation);
    io.to(roomId).emit("instructor:annotation-update", { annotations });
  });

  socket.on("instructor:annotation-clear", ({ roomId }) => {
    const annotations = roomManager.clearAnnotations(roomId);
    io.to(roomId).emit("instructor:annotation-cleared", { annotations });
  });

  socket.on("student:raise-hand", ({ roomId }) => {
    const user = roomManager.getUser(roomId, socket.id);
    if (user) {
      const handRaises = roomManager.raiseHand(roomId, socket.id, user.username);
      io.to(roomId).emit("raise-hand-update", {
        handRaises,
        users: roomManager.getUsers(roomId),
      });
    }
  });

  socket.on("student:lower-hand", ({ roomId }) => {
    const handRaises = roomManager.lowerHand(roomId, socket.id);
    io.to(roomId).emit("raise-hand-update", {
      handRaises,
      users: roomManager.getUsers(roomId),
    });
  });

  socket.on("instructor:grant-permission", ({ roomId, studentSocketId }) => {
    roomManager.grantPermission(roomId, studentSocketId);
    io.to(roomId).emit("permission-update", {
      studentSocketId,
      hasPermission: true,
      users: roomManager.getUsers(roomId),
      handRaises: Array.from(roomManager.getRoomState(roomId).handRaises),
    });
  });

  socket.on("instructor:revoke-permission", ({ roomId, studentSocketId }) => {
    roomManager.revokePermission(roomId, studentSocketId);
    io.to(roomId).emit("permission-update", {
      studentSocketId,
      hasPermission: false,
      users: roomManager.getUsers(roomId),
    });
  });

  socket.on("instructor:presentation-mode", ({ roomId, active }) => {
    socket.to(roomId).emit("presentation-mode-update", { active });
  });

  // ── PROBLEM PANEL: select a problem ───────────────────────
  socket.on("problem-select", ({ roomId, problemId }) => {
    roomManager.updateSelectedProblem(roomId, problemId);
    io.to(roomId).emit("problem-selected", { problemId });
  });

  // ── TYPING INDICATOR ─────────────────────────────────────
  socket.on("typing", ({ roomId, isTyping }) => {
    const user = roomManager.getUser(roomId, socket.id);
    if (user) {
      socket.to(roomId).emit("user-typing", {
        userId:   socket.id,
        username: user.username,
        isTyping,
      });
    }
  });

  // ── AI PAIR: cursor position relay ────────────────────────
  // The AI animation emits this so all collaborators see the AI cursor
  socket.on("ai-cursor-move", ({ roomId, selection }) => {
    socket.to(roomId).emit("ai-cursor-update", { selection });
  });

  // Clear AI cursor from all collaborators (called when animation ends)
  socket.on("ai-cursor-clear", ({ roomId }) => {
    socket.to(roomId).emit("ai-cursor-clear");
  });

  // ── WEBRTC LIVE VOICE CODING SIGNALING ────────────────────
  // Direct P2P signaling routing (offers, answers, ICE candidates)
  socket.on("webrtc:signal", ({ toSocketId, signalData }) => {
    io.to(toSocketId).emit("webrtc:signal", {
      fromSocketId: socket.id,
      signalData,
    });
  });

  // Broadcast voice status changes (mute, deafen, joined voice)
  socket.on("voice:state-change", ({ roomId, isMuted, isDeafened, isJoined }) => {
    socket.to(roomId).emit("voice:state-update", {
      socketId: socket.id,
      isMuted,
      isDeafened,
      isJoined,
    });
  });

  // Broadcast active speaking state (talking halo ring)
  socket.on("voice:speaking", ({ roomId, isSpeaking }) => {
    socket.to(roomId).emit("voice:speaking-update", {
      socketId: socket.id,
      isSpeaking,
    });
  });

  // ── TERMINAL: START INTERACTIVE EXECUTION ─────────────────
  // Spawns the code in interactive mode — process stdin stays open
  // so the user can send input while the program is running.
  //
  // Flow:
  //   1. ExecutionService.run() → InteractiveExecutor.execute() → spawn()
  //   2. stdout/stderr chunks   → "terminal:stdout" / "terminal:stderr"
  //   3. Process closes         → "terminal:exit"
  //   4. If already running     → old session is force-killed first (by manager)
  //
  // Frontend emits: terminal:start { code, language, roomId? }
  // Frontend listens: terminal:started, terminal:stdout, terminal:stderr,
  //                   terminal:exit, terminal:error
  socket.on("terminal:start", ({ code, language, roomId }) => {
    console.log(`[Server] terminal:start — socket: ${socket.id}  lang: ${language}`);

    if (!code || !language) {
      socket.emit("terminal:error", { message: "code and language are required." });
      return;
    }

    // Kick off interactive execution.
    // run() is async but its synchronous body handles spawn + session
    // registration before yielding, so terminal:started is emitted
    // AFTER the process is live (no race condition).
    executionService.run(
      {
        code,
        language,
        mode:     "interactive",
        socketId: socket.id,
        roomId:   roomId || null,
      },
      {
        // Each stdout chunk → real-time terminal output
        onStdout: (data) => {
          socket.emit("terminal:stdout", { data });
          executionManager.updateActivity(socket.id);
        },
        // Each stderr chunk → colored error output
        onStderr: (data) => {
          socket.emit("terminal:stderr", { data });
          executionManager.updateActivity(socket.id);
        },
        // Process closed (natural exit, kill, or timeout)
        onExit: (result) => {
          socket.emit("terminal:exit", {
            exitCode:    result.exitCode ?? 0,
            signal:      result.signal   || null,
            description: result.status?.description || "Completed",
            time:        result.time,
          });
        },
      }
    ).catch((err) => {
      // Validation errors or unexpected async failures
      console.error(`[Server] terminal:start error: ${err.message}`);
      socket.emit("terminal:error", { message: err.message });
    });

    // Notify client that the execution session is now live.
    // By this line, spawn() has already been called synchronously.
    socket.emit("terminal:started", { language });
  });

  // ── TERMINAL: SEND STDIN ──────────────────────────────────
  // Forwards the user's typed line to the running process stdin.
  // The input string should include the newline (e.g. "42\n") so
  // programs that read line-by-line (scanf, input(), Scanner) get
  // a complete line.
  //
  // Frontend emits: terminal:stdin { input: string }
  socket.on("terminal:stdin", ({ input }) => {
    if (typeof input !== "string" || input.length === 0) return;

    const sent = executionManager.sendInput(socket.id, input);
    if (sent) {
      executionManager.updateActivity(socket.id);
    } else {
      // Process not running — tell the frontend so it can update UI
      socket.emit("terminal:error", { message: "No process is running to receive input." });
    }
  });

  // ── TERMINAL: STOP EXECUTION ──────────────────────────────
  // Triggered when the user clicks "Stop" in the terminal UI.
  //
  // Workflow (inside ExecutionManager.stopExecution):
  //   Phase 1 → SIGTERM sent immediately (polite shutdown).
  //   Phase 2 → after 3 s grace period, SIGKILL if still alive.
  //   Cleanup → timers cleared, listeners removed, Map entry deleted.
  //
  // The frontend should listen for "terminal:stopped" to update UI.
  socket.on("terminal:stop", () => {
    console.log(`[Server] terminal:stop received from socket: ${socket.id}`);

    if (!executionManager.hasExecution(socket.id)) {
      // Nothing running — ack immediately so the frontend can reset.
      socket.emit("terminal:stopped", {
        reason: "no-active-execution",
        message: "No execution was running.",
      });
      return;
    }

    // Delegate the two-phase kill to ExecutionManager.
    executionManager.stopExecution(socket.id);

    socket.emit("terminal:stopped", {
      reason:  "user-stop",
      message: "Execution stopped by user.",
    });
  });




  // ── DISCONNECT ────────────────────────────────────────────
  // Full cleanup sequence on socket drop:
  //   1. Remove user from collaborative room (room state + broadcast).
  //   2. Kill any active execution session — SIGKILL immediately,
  //      no grace period.  A disconnected client cannot receive
  //      output anyway so there is no value in a graceful stop.
  socket.on("disconnect", (reason) => {
    console.log(`[-] Socket disconnected: ${socket.id}  [reason=${reason}]`);

    // ── Step 1: Room cleanup ────────────────────────────────
    const roomId = roomManager.getUserRoom(socket.id);
    if (roomId) {
      roomManager.removeUser(roomId, socket.id);
      io.to(roomId).emit("user-left", {
        userId: socket.id,
        users:  roomManager.getUsers(roomId),
      });
    }

    // ── Step 2: Execution cleanup ───────────────────────────
    // killExecution() handles: SIGKILL, listener removal, timer
    // clearing, and Map entry deletion in one atomic call.
    if (executionManager.hasExecution(socket.id)) {
      console.log(`[Server] Killing execution for disconnected socket: ${socket.id}`);
      executionManager.killExecution(socket.id, "socket-disconnect");
    }
  });
});

// ── Graceful shutdown ─────────────────────────────────────────
// On SIGTERM (e.g. Docker stop, Railway deploy) we kill all active
// child processes before the Node process exits, so no orphaned
// OS processes are left behind.
process.on("SIGTERM", () => {
  console.log("\n[Server] SIGTERM received — shutting down gracefully.");
  executionManager.destroy();
  httpServer.close(() => {
    console.log("[Server] HTTP server closed.");
    process.exit(0);
  });
});

// ── Start server & Connect Database ───────────────────────────
connectDB();

const PORT = process.env.PORT || 5000;
httpServer.listen(PORT, () => {
  console.log(`\n🚀 Server running on http://localhost:${PORT}`);
  console.log(`   Accepting connections from: ${CLIENT_URL}\n`);
});