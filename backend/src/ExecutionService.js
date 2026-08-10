// ============================================================
// ExecutionService.js  —  Application-level façade for code execution
//
// PURPOSE
// ────────────────────────────────────────────────────────────
// ExecutionService is the single entry point for all code execution
// requests — whether they come from the REST endpoint (batch) or a
// Socket.IO event (interactive).
//
// It does THREE things:
//   1. Validate the incoming request object.
//   2. Ask ExecutorFactory for the correct strategy.
//   3. Ask that strategy to execute, then register the session in
//      ExecutionManager so lifecycle management can begin.
//
// STREAMING (callbacks parameter)
// ────────────────────────────────────────────────────────────
// The second argument to run() is an optional callbacks object:
//
//   {
//     onStdout(text: string)  — called for each stdout chunk
//     onStderr(text: string)  — called for each stderr chunk
//     onExit(result: object)  — called when process closes
//   }
//
// Callers (server.js socket handlers) pass closures that emit
// Socket.IO events, e.g.:
//
//   executionService.run(request, {
//     onStdout: (data) => socket.emit("terminal:stdout", { data }),
//     onStderr: (data) => socket.emit("terminal:stderr", { data }),
//     onExit:   (r)    => socket.emit("terminal:exit",   r),
//   });
//
// This keeps socket logic in server.js and streaming plumbing here.
//
// WHAT IT DOES NOT DO
// ────────────────────────────────────────────────────────────
//  ✗  It does not know HOW to execute code        → that is the executor
//  ✗  It does not manage child process lifecycles  → that is ExecutionManager
//  ✗  It does not contain transport logic          → that stays in server.js
//
// DEPENDENCY INJECTION
// ────────────────────────────────────────────────────────────
// ExecutionManager is injected via the constructor so the service
// can be tested in isolation by passing a mock manager.
//
// ARCHITECTURE DIAGRAM
// ────────────────────────────────────────────────────────────
//
//  server.js (REST / Socket)
//       │
//       ▼
//  ExecutionService.run(request, callbacks?)
//       │
//       ├── ExecutorFactory.getExecutor(mode)
//       │         │
//       │         ▼
//       │    ExecutionStrategy (interface)
//       │      ├── BatchExecutor.execute()        → exec()  [batch]
//       │      └── InteractiveExecutor.execute()  → spawn() [interactive]
//       │
//       ├── Attach stdout/stderr callbacks if provided
//       │
//       └── ExecutionManager.createExecution(socketId, { child, promise, … })
//                 └── Lifecycle: timers, listeners, cleanup, kill
// ============================================================

const { ExecutorFactory, EXECUTION_MODES } = require("./executors/ExecutorFactory");

class ExecutionService {
  /**
   * @param {import('./executionManager').ExecutionManager} executionManager
   *   Injected at construction time so the service does not create
   *   its own singleton — that decision belongs to server.js.
   */
  constructor(executionManager) {
    if (!executionManager) {
      throw new Error("[ExecutionService] executionManager is required.");
    }
    this._manager = executionManager;
  }

  // ── Public API ───────────────────────────────────────────────

  /**
   * run()
   *
   * The single entry point for all execution requests.
   *
   * @param {object}       request
   * @param {string}       request.code
   * @param {string}       request.language
   * @param {string}       [request.stdin=""]       batch mode only
   * @param {string}       [request.mode="batch"]   "batch" | "interactive"
   * @param {string|null}  [request.socketId]       null for REST requests
   * @param {string|null}  [request.roomId]
   *
   * @param {object}       [callbacks={}]           streaming hooks (interactive)
   * @param {Function}     [callbacks.onStdout]     called per stdout chunk
   * @param {Function}     [callbacks.onStderr]     called per stderr chunk
   * @param {Function}     [callbacks.onExit]       called when process closes
   *
   * @returns {Promise<object>}  { stdout, stderr, status, time, memory }
   */
  async run(request, callbacks = {}) {
    // ── Step 1: Validate ──────────────────────────────────────
    this._validate(request);

    const {
      code,
      language,
      stdin    = "",
      mode     = EXECUTION_MODES.BATCH,
      socketId = null,
      roomId   = null,
    } = request;

    console.log(
      `[ExecutionService] run() — mode=${mode}  lang=${language}  ` +
      `socket=${socketId || "REST"}`
    );

    // ── Step 2: Get the correct executor ──────────────────────
    const executor = ExecutorFactory.getExecutor(mode);

    // ── Step 3: Execute ───────────────────────────────────────
    const { child, promise } = executor.execute({ code, language, stdin, socketId, roomId });

    // ── Step 4a: Early-exit path (child = null) ───────────────
    // Language unsupported, runtime missing, or spawn error.
    // Route the error result through callbacks so the terminal can
    // display it, then clean up.
    if (!child) {
      // For interactive mode, pipe the error result through callbacks
      // so the terminal shows the error message instead of nothing.
      if (callbacks.onStdout || callbacks.onStderr || callbacks.onExit) {
        promise.then((result) => {
          if (result.stderr) callbacks.onStderr?.(result.stderr);
          if (result.stdout) callbacks.onStdout?.(result.stdout);
          callbacks.onExit?.(result);
        }).catch(() => {});
      }

      // Still register session so ExecutionManager cleanup is consistent.
      if (socketId) {
        this._manager.createExecution(socketId, {
          roomId, language, mode: executor.describe(), child: null, promise,
        });
      }

      return promise;
    }

    // ── Step 4b: Normal path — attach streaming callbacks ─────
    // Listeners are added BEFORE createExecution() so we never miss
    // the first data event (Node.js event loop guarantees ordering).
    if (callbacks.onStdout) {
      child.stdout?.on("data", (chunk) => callbacks.onStdout(chunk.toString()));
    }
    if (callbacks.onStderr) {
      child.stderr?.on("data", (chunk) => callbacks.onStderr(chunk.toString()));
    }

    // ── Step 5: Register in ExecutionManager (socket only) ────
    // REST batch requests have no socketId and are stateless.
    // Socket requests (interactive and future socket batch) are tracked
    // so they can be killed on disconnect or timeout.
    if (socketId) {
      this._manager.createExecution(socketId, {
        roomId,
        language,
        mode: executor.describe(),
        child,
        promise,
      });
    }

    // ── Step 6: Attach exit callback ──────────────────────────
    if (callbacks.onExit) {
      promise.then((result) => callbacks.onExit(result)).catch(() => {});
    }

    return promise;
  }

  /**
   * runBatch()
   *
   * Convenience wrapper for the stateless REST endpoint.
   * Equivalent to run({ code, language, stdin, mode: "batch" }).
   *
   * No socketId → no ExecutionManager session → pure fire-and-forget.
   * Behaviour is IDENTICAL to the original executeCode().
   *
   * @param {string} code
   * @param {string} language
   * @param {string} [stdin=""]
   * @returns {Promise<object>}
   */
  async runBatch(code, language, stdin = "") {
    return this.run({ code, language, stdin, mode: EXECUTION_MODES.BATCH });
  }

  // ── Private helpers ───────────────────────────────────────────

  /**
   * _validate()
   * @private
   */
  _validate(request) {
    if (!request || typeof request !== "object") {
      throw new Error("[ExecutionService] request must be a plain object.");
    }
    if (!request.code || typeof request.code !== "string") {
      throw new Error("[ExecutionService] request.code is required and must be a string.");
    }
    if (!request.language || typeof request.language !== "string") {
      throw new Error("[ExecutionService] request.language is required and must be a string.");
    }
  }
}

module.exports = { ExecutionService, EXECUTION_MODES };
