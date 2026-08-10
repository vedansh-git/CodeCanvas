// ============================================================
// executionManager.js  —  Production-safe execution session manager
//
// RESPONSIBILITIES
// ────────────────────────────────────────────────────────────
//  1. Lifecycle tracking  — every child process is registered on
//     creation and automatically removed when it finishes, is
//     killed, or times out.
//
//  2. Disconnect cleanup  — killExecution() kills the child, strips
//     all listeners, clears timers, and removes the Map entry so
//     no resources leak when a socket drops.
//
//  3. Two-phase stop      — stopExecution() sends SIGTERM, waits
//     SIGTERM_GRACE_MS, then escalates to SIGKILL if needed.
//
//  4. Dual timeout system —
//       maxTimeoutId  : hard wall-clock limit (MAX_EXECUTION_MS)
//       idleTimeoutId : inactivity limit (IDLE_TIMEOUT_MS), reset
//                       every time updateActivity() is called.
//
//  5. Memory safety       — _removeChildListeners() strips every
//     event listener from stdout / stderr / stdin / the process
//     itself before the reference is nulled, preventing Node from
//     holding the objects alive through the listener graph.
//
//  6. Error containment   — an 'error' listener is attached to
//     every child process so that spawn failures and broken-pipe
//     errors never reach Node's uncaughtException handler and
//     never crash the server.
//
// DESIGN RULES
// ────────────────────────────────────────────────────────────
//  • Socket handlers MUST NOT touch ChildProcess objects directly.
//  • All process interaction goes through public methods below.
//  • Private methods are prefixed with _  and must not be called
//    from outside this module.
// ============================================================

// ── Timeout constants ─────────────────────────────────────────
const MAX_EXECUTION_MS  = 30_000;   // 30 s hard wall-clock limit
const IDLE_TIMEOUT_MS   = 20_000;   // 20 s without any I/O activity
const SIGTERM_GRACE_MS  =  3_000;   //  3 s to exit cleanly after SIGTERM

// ── Execution status enum ─────────────────────────────────────
// Frozen so callers get a TypeError if they accidentally mutate it.
const EXECUTION_STATUSES = Object.freeze({
  STARTING:       "starting",        // session created, process not yet launched
  RUNNING:        "running",         // process is executing
  WAITING_INPUT:  "waiting-input",   // process blocked on stdin (interactive)
  COMPLETED:      "completed",       // process exited normally (exit code 0 or non-zero)
  KILLED:         "killed",          // killed by user request or disconnect
  TIMEOUT:        "timeout",         // max wall-clock or idle timeout exceeded
  ERROR:          "error",           // internal or spawn error
});

// ────────────────────────────────────────────────────────────
// ExecutionSession shape  (plain JS object, stored in the Map)
//
// {
//   socketId          : string
//   roomId            : string | null
//   language          : string
//   mode              : string              ← "batch" | "interactive"
//   childProcess      : ChildProcess | null ← nulled after cleanup
//   promise           : Promise<ExecutionResult>
//   executionStatus   : EXECUTION_STATUSES value
//   executionStartTime: number   (Date.now())
//   lastActivityTime  : number   (updated by updateActivity)
//   maxTimeoutId      : NodeJS.Timeout | null  ← wall-clock timer
//   idleTimeoutId     : NodeJS.Timeout | null  ← inactivity timer
//   killReason        : string | null          ← why it was killed
// }
// ────────────────────────────────────────────────────────────

class ExecutionManager {
  constructor() {
    /**
     * Active execution sessions keyed by socketId.
     * @type {Map<string, object>}
     */
    this.executions = new Map();
  }

  // ╔══════════════════════════════════════════════════════════╗
  // ║                   PUBLIC  API                            ║
  // ╚══════════════════════════════════════════════════════════╝

  /**
   * createExecution()
   *
   * Registers a new execution session.  If the socket already owns
   * a session it is force-killed first so there is never more than
   * one child process per socket.
   *
   * After registration the method:
   *   • starts the 30 s max-execution timer
   *   • starts the 20 s idle timer
   *   • attaches an error listener to the child so spawn/pipe errors
   *     are absorbed here instead of crashing the server
   *   • hooks the promise so the session is auto-cleaned on natural exit
   *
   * @param {string}            socketId
   * @param {object}            opts
   * @param {string|null}       opts.roomId
   * @param {string}            opts.language
   * @param {string}            [opts.mode="batch"]  — executor descriptor
   * @param {ChildProcess|null} opts.child    — null for early-exit results
   * @param {Promise<object>}   opts.promise  — resolves when process exits
   * @returns {object}  The newly created ExecutionSession
   */
  createExecution(socketId, { roomId = null, language, mode = "batch", child, promise }) {
    // ── Guard: one session per socket ──────────────────────
    if (this.hasExecution(socketId)) {
      this._log("warn", socketId, "Already has an active session — force-killing before creating a new one.");
      this.killExecution(socketId);
    }

    const now = Date.now();

    const session = {
      socketId,
      roomId,
      language,
      mode,                       // "batch" | "interactive" — set by executor
      childProcess:       child,
      promise,
      executionStatus:    EXECUTION_STATUSES.STARTING,
      executionStartTime: now,
      lastActivityTime:   now,
      maxTimeoutId:       null,   // 30 s wall-clock limit
      idleTimeoutId:      null,   // 20 s inactivity limit
      killReason:         null,
    };

    this.executions.set(socketId, session);
    this._log("info", socketId, `Session created  [lang=${language}  mode=${mode}  room=${roomId || "none"}]`);

    // ── Attach error absorber to child process ──────────────
    // Without this, an ENOENT spawn error or a broken-pipe write
    // would emit an 'error' event that reaches Node's uncaught
    // exception handler and crashes the server.
    if (child) {
      child.on("error", (err) => {
        // Only warn — the promise's exec callback handles error state.
        this._log("warn", socketId, `Child process error event: ${err.message}`);
      });

      // Also absorb stream-level errors on stdin/stdout/stderr.
      child.stdout?.on("error", (err) =>
        this._log("warn", socketId, `stdout stream error: ${err.message}`)
      );
      child.stderr?.on("error", (err) =>
        this._log("warn", socketId, `stderr stream error: ${err.message}`)
      );
      child.stdin?.on("error", (err) =>
        this._log("warn", socketId, `stdin stream error: ${err.message}`)
      );
    }

    // ── Start dual timers ───────────────────────────────────
    this._startMaxTimer(socketId);
    this._startIdleTimer(socketId);

    // ── Auto-cleanup on natural process exit ────────────────
    // When the promise resolves the process has already exited.
    // We still need to clean up our timers and Map entry.
    promise
      .then(() => {
        const s = this.executions.get(socketId);
        if (!s) return; // Already cleaned up by kill/timeout path.
        // Only set COMPLETED if we haven't already moved to a terminal state.
        if (
          s.executionStatus !== EXECUTION_STATUSES.KILLED &&
          s.executionStatus !== EXECUTION_STATUSES.TIMEOUT &&
          s.executionStatus !== EXECUTION_STATUSES.ERROR
        ) {
          s.executionStatus = EXECUTION_STATUSES.COMPLETED;
          this._log("info", socketId, "Execution finished naturally — cleaning up.");
        }
        this.cleanupExecution(socketId);
      })
      .catch((err) => {
        const s = this.executions.get(socketId);
        if (s) {
          s.executionStatus = EXECUTION_STATUSES.ERROR;
          this._log("error", socketId, `Promise rejected: ${err.message}`);
        }
        this.cleanupExecution(socketId);
      });

    return session;
  }

  /**
   * getExecution()
   *
   * Returns the active ExecutionSession for a socket, or null.
   *
   * @param {string} socketId
   * @returns {object|null}
   */
  getExecution(socketId) {
    return this.executions.get(socketId) ?? null;
  }

  /**
   * hasExecution()
   *
   * Guard check — returns true if the socket has an active session.
   *
   * @param {string} socketId
   * @returns {boolean}
   */
  hasExecution(socketId) {
    return this.executions.has(socketId);
  }

  /**
   * updateActivity()
   *
   * Records the current time as the last I/O activity timestamp and
   * resets the idle timer so it does not fire prematurely.
   * Call this whenever the process produces stdout/stderr output or
   * the user sends stdin input.
   *
   * @param {string} socketId
   * @returns {boolean}  true if the session existed and was updated.
   */
  updateActivity(socketId) {
    const session = this.executions.get(socketId);
    if (!session) return false;
    session.lastActivityTime = Date.now();
    // Reset the idle timer — activity resets the 20 s countdown.
    this._startIdleTimer(socketId);
    return true;
  }

  /**
   * updateStatus()
   *
   * Explicitly sets the executionStatus field on a session.
   * Used by callers that need to reflect state transitions
   * (e.g. "running" → "waiting-input" when interactive mode
   * detects a readline prompt).
   *
   * @param {string} socketId
   * @param {string} status — one of EXECUTION_STATUSES values.
   * @returns {boolean}
   */
  updateStatus(socketId, status) {
    const session = this.executions.get(socketId);
    if (!session) return false;
    session.executionStatus = status;
    return true;
  }

  /**
   * sendInput()
   *
   * Writes bytes to the child's stdin stream.
   * In batch mode this is effectively a no-op (stdin is already
   * satisfied by shell file-redirection at launch time).
   * This method is the correct entry point for interactive mode.
   *
   * @param {string} socketId
   * @param {string} input — raw text, caller must include "\n" if required.
   * @returns {boolean}  true if the write succeeded.
   */
  sendInput(socketId, input) {
    const session = this.executions.get(socketId);
    if (!session) {
      this._log("warn", socketId, "sendInput — no active session.");
      return false;
    }
    if (!session.childProcess) {
      this._log("warn", socketId, "sendInput — no child process reference.");
      return false;
    }
    const stdinStream = session.childProcess.stdin;
    if (!stdinStream || stdinStream.destroyed) {
      this._log("warn", socketId, "sendInput — stdin stream is closed or destroyed.");
      return false;
    }
    try {
      stdinStream.write(input);
      this.updateActivity(socketId);
      this._log("info", socketId, `sendInput — wrote ${input.length} byte(s).`);
      return true;
    } catch (err) {
      this._log("error", socketId, `sendInput write error: ${err.message}`);
      return false;
    }
  }

  /**
   * stopExecution()
   *
   * Two-phase graceful stop:
   *   Phase 1 — send SIGTERM (polite shutdown request).
   *   Phase 2 — wait SIGTERM_GRACE_MS (3 s).  If the process is
   *             still alive, escalate to SIGKILL.
   *
   * After either phase succeeds, cleanupExecution() is called.
   * This is the handler for the "terminal:stop" socket event.
   *
   * @param {string} socketId
   * @returns {boolean}  true if a signal was sent.
   */
  stopExecution(socketId) {
    const session = this.executions.get(socketId);
    if (!session) {
      this._log("warn", socketId, "stopExecution — no active session.");
      return false;
    }
    if (!session.childProcess) {
      this.cleanupExecution(socketId);
      return false;
    }

    const child = session.childProcess;
    this._log("info", socketId, "stopExecution — sending SIGTERM (phase 1).");
    session.executionStatus = EXECUTION_STATUSES.KILLED;
    session.killReason      = "user-stop";

    // ── Phase 1: SIGTERM ──────────────────────────────────
    let phase1Succeeded = false;
    try {
      child.kill("SIGTERM");
      phase1Succeeded = true;
    } catch (err) {
      // Process may already be dead — that is fine.
      this._log("warn", socketId, `SIGTERM threw: ${err.message} — process may have already exited.`);
    }

    // ── Phase 2: escalate to SIGKILL after grace period ───
    // We schedule this regardless of whether SIGTERM succeeded,
    // as a safety net.  If the process exits before the timeout
    // fires, cleanupExecution() will have already run and the
    // Set entry will be gone — the timeout callback detects this
    // via hasExecution() and becomes a no-op.
    setTimeout(() => {
      if (!this.hasExecution(socketId)) return; // Already cleaned up.
      this._log("warn", socketId, `Process did not exit within ${SIGTERM_GRACE_MS}ms — escalating to SIGKILL (phase 2).`);
      try {
        child.kill("SIGKILL");
      } catch (_) {
        // Already exited between the check and the kill call — fine.
      }
      this.cleanupExecution(socketId);
    }, SIGTERM_GRACE_MS);

    return phase1Succeeded;
  }

  /**
   * killExecution()
   *
   * Immediate hard kill — sends SIGKILL (cannot be caught or
   * ignored by the child) then calls cleanupExecution().
   * Use this for disconnect cleanup and timeout expiry where
   * a graceful period is not appropriate.
   *
   * @param {string} socketId
   * @param {string} [reason="killed"] — recorded in session.killReason for logging.
   * @returns {boolean}  true if SIGKILL was sent.
   */
  killExecution(socketId, reason = "killed") {
    const session = this.executions.get(socketId);
    if (!session) return false; // Already gone — idempotent.

    session.executionStatus = EXECUTION_STATUSES.KILLED;
    session.killReason      = reason;

    let killed = false;
    if (session.childProcess) {
      try {
        session.childProcess.kill("SIGKILL");
        killed = true;
        this._log("info", socketId, `killExecution — SIGKILL sent  [reason=${reason}].`);
      } catch (err) {
        // Process already exited — treat as a successful kill.
        this._log("warn", socketId, `killExecution — kill() threw (process likely already exited): ${err.message}`);
        killed = true;
      }
    }

    this.cleanupExecution(socketId);
    return killed;
  }

  /**
   * cleanupExecution()
   *
   * Releases ALL resources held by a session in a safe order:
   *   1. Clear the max-execution timer (maxTimeoutId).
   *   2. Clear the idle timer (idleTimeoutId).
   *   3. Remove all event listeners from the child process streams
   *      (stdout, stderr, stdin, the process itself) to prevent
   *      memory leaks through the EventEmitter listener graph.
   *   4. Null out the childProcess reference so the object can be
   *      garbage-collected.
   *   5. Delete the session entry from the Map.
   *
   * cleanupExecution() is idempotent — calling it on an already-
   * cleaned session is a safe no-op.
   *
   * NOTE: This method does NOT kill the child process.
   * Always call killExecution() or stopExecution() first when you
   * want to terminate the process.  Those methods call
   * cleanupExecution() internally after killing.
   *
   * @param {string} socketId
   */
  cleanupExecution(socketId) {
    const session = this.executions.get(socketId);
    if (!session) return; // Idempotent — already cleaned up.

    const status = session.executionStatus;

    // ── Step 1 & 2: clear both timers ──────────────────────
    this._clearTimer(session, "maxTimeoutId");
    this._clearTimer(session, "idleTimeoutId");

    // ── Step 3: strip all child process listeners ───────────
    this._removeChildListeners(session);

    // ── Step 4: null the child process reference ────────────
    // This breaks the strong reference so the GC can collect the
    // ChildProcess object once all pending callbacks drain.
    session.childProcess = null;

    // ── Step 5: delete from Map ─────────────────────────────
    this.executions.delete(socketId);

    this._log(
      "info",
      socketId,
      `Cleanup complete  [finalStatus=${status}  reason=${session.killReason || "natural"}].`
    );
  }

  /**
   * getStats()
   *
   * Returns a serialisable snapshot of all active sessions.
   * Intentionally excludes raw ChildProcess handles and Promises.
   * Used by the /health endpoint.
   *
   * @returns {{ totalActive: number, executions: object[] }}
   */
  getStats() {
    const now = Date.now();
    return {
      totalActive: this.executions.size,
      executions: Array.from(this.executions.values()).map((s) => ({
        socketId:     s.socketId,
        roomId:       s.roomId,
        language:     s.language,
        mode:         s.mode,          // which executor produced this session
        status:       s.executionStatus,
        killReason:   s.killReason,
        runningForMs: now - s.executionStartTime,
        idleForMs:    now - s.lastActivityTime,
      })),
    };
  }

  /**
   * destroy()
   *
   * Emergency shutdown.  Kills every active execution and empties
   * the Map.  Call from the server's SIGTERM/SIGINT handler to avoid
   * leaving orphaned OS processes after the Node process exits.
   */
  destroy() {
    this._log("info", "SERVER", `destroy() — killing all ${this.executions.size} active session(s).`);
    // Snapshot keys first; killExecution() mutates the Map mid-iteration.
    const socketIds = Array.from(this.executions.keys());
    for (const socketId of socketIds) {
      this.killExecution(socketId, "server-shutdown");
    }
    // Belt-and-suspenders: ensure the Map is truly empty.
    this.executions.clear();
    this._log("info", "SERVER", "destroy() complete.");
  }

  // ╔══════════════════════════════════════════════════════════╗
  // ║                  PRIVATE  HELPERS                        ║
  // ╚══════════════════════════════════════════════════════════╝

  /**
   * _startMaxTimer()
   *
   * Starts (or restarts) the 30 s hard wall-clock timer.
   * When it fires the session is marked TIMEOUT and force-killed.
   *
   * @private
   * @param {string} socketId
   */
  _startMaxTimer(socketId) {
    const session = this.executions.get(socketId);
    if (!session) return;

    // Clear any previous timer before starting a new one.
    this._clearTimer(session, "maxTimeoutId");

    session.maxTimeoutId = setTimeout(() => {
      const s = this.executions.get(socketId);
      if (!s) return; // Already cleaned up — nothing to do.

      // Only act if we are still in an active state.
      if (
        s.executionStatus === EXECUTION_STATUSES.COMPLETED ||
        s.executionStatus === EXECUTION_STATUSES.KILLED
      ) return;

      this._log(
        "warn",
        socketId,
        `MAX execution timeout hit (${MAX_EXECUTION_MS}ms) — force-killing.`
      );
      s.executionStatus = EXECUTION_STATUSES.TIMEOUT;
      s.killReason      = "max-timeout";
      this.killExecution(socketId, "max-timeout");
    }, MAX_EXECUTION_MS);
  }

  /**
   * _startIdleTimer()
   *
   * Starts (or restarts) the 20 s idle-inactivity timer.
   * Every call to updateActivity() resets this timer.
   * When it fires the session is marked TIMEOUT and force-killed.
   *
   * @private
   * @param {string} socketId
   */
  _startIdleTimer(socketId) {
    const session = this.executions.get(socketId);
    if (!session) return;

    // Clear existing idle timer — we are resetting the countdown.
    this._clearTimer(session, "idleTimeoutId");

    session.idleTimeoutId = setTimeout(() => {
      const s = this.executions.get(socketId);
      if (!s) return;

      if (
        s.executionStatus === EXECUTION_STATUSES.COMPLETED ||
        s.executionStatus === EXECUTION_STATUSES.KILLED
      ) return;

      this._log(
        "warn",
        socketId,
        `IDLE timeout hit (${IDLE_TIMEOUT_MS}ms without activity) — force-killing.`
      );
      s.executionStatus = EXECUTION_STATUSES.TIMEOUT;
      s.killReason      = "idle-timeout";
      this.killExecution(socketId, "idle-timeout");
    }, IDLE_TIMEOUT_MS);
  }

  /**
   * _clearTimer()
   *
   * Safely clears a named timer on the session object and nulls the
   * field.  No-op if the timer is already null.
   *
   * @private
   * @param {object} session  — live session reference (not socketId)
   * @param {string} field    — "maxTimeoutId" | "idleTimeoutId"
   */
  _clearTimer(session, field) {
    if (session[field] !== null) {
      clearTimeout(session[field]);
      session[field] = null;
    }
  }

  /**
   * _removeChildListeners()
   *
   * Strips ALL event listeners from the child process object and its
   * stdio streams.  This is the most critical step for memory safety:
   * Node's EventEmitter retains a strong reference to every listener
   * closure; removing them lets the GC collect those closures along
   * with anything they captured in their scope.
   *
   * Errors thrown during removal are caught and logged so that a
   * single bad stream never blocks the rest of the cleanup.
   *
   * @private
   * @param {object} session  — live session reference
   */
  _removeChildListeners(session) {
    const child = session.childProcess;
    if (!child) return;

    const streams = [
      { name: "stdout", stream: child.stdout },
      { name: "stderr", stream: child.stderr },
      { name: "stdin",  stream: child.stdin  },
    ];

    // Remove all listeners from each stdio stream.
    for (const { name, stream } of streams) {
      if (!stream) continue;
      try {
        stream.removeAllListeners();
      } catch (err) {
        this._log(
          "warn",
          session.socketId,
          `_removeChildListeners — error removing ${name} listeners: ${err.message}`
        );
      }
    }

    // Remove all listeners from the process itself (exit, error, close, …).
    try {
      child.removeAllListeners();
    } catch (err) {
      this._log(
        "warn",
        session.socketId,
        `_removeChildListeners — error removing child process listeners: ${err.message}`
      );
    }
  }

  /**
   * _log()
   *
   * Centralised, structured logger.  All EM log lines share the
   * same prefix format so they are easy to grep from server output.
   *
   * @private
   * @param {"info"|"warn"|"error"} level
   * @param {string}                socketId  — use "SERVER" for global events
   * @param {string}                message
   */
  _log(level, socketId, message) {
    const ts     = new Date().toISOString();
    const prefix = `[EM][${ts}][${socketId.slice(0, 8)}]`;
    const line   = `${prefix} ${message}`;

    switch (level) {
      case "warn":  console.warn(line);  break;
      case "error": console.error(line); break;
      default:      console.log(line);   break;
    }
  }
}

// ── Module exports ────────────────────────────────────────────
module.exports = { ExecutionManager, EXECUTION_STATUSES };
