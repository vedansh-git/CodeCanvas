// ============================================================
// InteractiveExecutor.js  —  Real-time interactive terminal execution
//
// PURPOSE
// ────────────────────────────────────────────────────────────
// Implements interactive terminal mode where:
//   • The child process is kept alive with stdin open.
//   • stdout / stderr are streamed chunk-by-chunk via callbacks
//     (attached by ExecutionService before session registration).
//   • The user can type into stdin while the program is running.
//   • The process terminates naturally, on user stop, or on timeout.
//
// DIFFERENCES FROM BatchExecutor
// ────────────────────────────────────────────────────────────
//   BatchExecutor     → child_process.exec()
//                       buffers all output, resolves once on exit,
//                       stdin pre-loaded via shell < redirection.
//
//   InteractiveExecutor → child_process.spawn()
//                         emits "data" events as output arrives,
//                         stdin pipe stays open for user input,
//                         promise resolves on process close.
//
// BUFFERING NOTES
// ────────────────────────────────────────────────────────────
// By default many runtimes buffer stdout when piped:
//   Python  → solved with PYTHONUNBUFFERED=1 env var
//   Node.js → streams immediately (no issue)
//   Java    → user must call System.out.flush() in their code
//   C/C++   → user must call fflush(stdout) or use endl/flush
//   Go      → fmt.Println flushes automatically
//   Rust    → println! flushes automatically
// ============================================================

const { ExecutionStrategy } = require("./ExecutionStrategy");
const { buildRunCommand }   = require("../codeRunner");
const { spawn }             = require("child_process");
const fs                    = require("fs");
const os                    = require("os");

class InteractiveExecutor extends ExecutionStrategy {
  /**
   * execute()
   *
   * Builds the language-specific shell command (reusing buildRunCommand
   * from codeRunner so there is zero duplication), writes the source
   * code to a temp file, then spawns the process with stdio: "pipe"
   * so stdin stays open for live user input.
   *
   * Returns { child, promise } synchronously:
   *   child   — the live ChildProcess (stdout/stderr attached by ExecutionService)
   *   promise — resolves with a result object when the process closes
   *
   * @param {object} context
   * @param {string} context.code
   * @param {string} context.language
   * @returns {{ child: ChildProcess|null, promise: Promise<object> }}
   */
  execute(context) {
    const { code, language } = context;
    const timestamp = Date.now();

    // ── Reuse BatchExecutor's language → command mapping ──────
    // buildRunCommand handles all 7 languages, python detection,
    // Java class rename, etc.  We get the same filePath and
    // runCommand that batch mode uses — zero duplication.
    const { filePath, runCommand, finalCode, earlyResult } =
      buildRunCommand(language, code, timestamp);

    // Early exit: runtime missing or unsupported language.
    // Return null child so ExecutionService can route callbacks.
    if (earlyResult) {
      console.warn(`[Interactive] Early exit for lang=${language}: ${earlyResult.stderr?.slice(0, 80)}`);
      return { child: null, promise: Promise.resolve(earlyResult) };
    }

    // ── Write source code to temp file ────────────────────────
    try {
      fs.writeFileSync(filePath, finalCode, "utf8");
    } catch (writeErr) {
      return {
        child: null,
        promise: Promise.resolve({
          stdout: "", stderr: `Failed to write source file: ${writeErr.message}`,
          exitCode: -1, signal: null,
          status: { id: 4, description: "Internal Error" },
          time: null, memory: null,
        }),
      };
    }

    // ── Build process environment ──────────────────────────────
    // PYTHONUNBUFFERED=1 forces Python to flush stdout immediately
    // so chunks arrive at the frontend in real-time.
    const env = { ...process.env };
    if (language === "python") env.PYTHONUNBUFFERED = "1";

    console.log(`[Interactive] Spawning — lang=${language}  cmd=${runCommand.slice(0, 80)}`);
    const startTime = Date.now();

    // ── Spawn with shell so compound commands work (e.g. g++ && ./out) ──
    // shell: true  → cmd.exe on Windows, /bin/sh on POSIX
    // stdio: "pipe" → keeps stdin open; ExecutionManager.sendInput() writes here
    let child;
    try {
      child = spawn(runCommand, {
        shell: true,
        stdio: "pipe",
        env,
        cwd: os.tmpdir(),
      });
    } catch (spawnErr) {
      // Synchronous spawn errors (e.g. shell not found)
      return {
        child: null,
        promise: Promise.resolve({
          stdout: "", stderr: `Spawn error: ${spawnErr.message}`,
          exitCode: -1, signal: null,
          status: { id: 4, description: "Spawn Error" },
          time: null, memory: null,
        }),
      };
    }

    // ── Promise resolves when the process closes ──────────────
    // stdout/stderr data listeners are NOT attached here — that is
    // ExecutionService's responsibility (via the callbacks argument).
    // We only listen for "close" and "error" to resolve the promise.
    const promise = new Promise((resolve) => {
      child.on("close", (exitCode, signal) => {
        const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);

        // Temp file cleanup — same as BatchExecutor
        try { fs.unlinkSync(filePath); } catch (_) {}

        console.log(
          `[Interactive] Process closed — exitCode=${exitCode}  signal=${signal}  time=${elapsed}s`
        );

        resolve({
          // stdout/stderr were streamed chunk-by-chunk; no buffered content here.
          stdout:   "",
          stderr:   "",
          exitCode: exitCode ?? -1,
          signal:   signal || null,
          status: {
            id:          exitCode === 0 ? 3 : 4,
            description: signal        ? "Killed"
                       : exitCode === 0 ? "Completed"
                       :                  "Runtime Error",
          },
          time:   elapsed,
          memory: null,
        });
      });

      child.on("error", (err) => {
        // e.g. ENOENT if the compiled binary is missing after compile error
        console.error(`[Interactive] Child process error: ${err.message}`);
        try { fs.unlinkSync(filePath); } catch (_) {}
        resolve({
          stdout: "", stderr: err.message,
          exitCode: -1, signal: null,
          status: { id: 4, description: "Process Error" },
          time: null, memory: null,
        });
      });
    });

    return { child, promise };
  }

  /**
   * describe()
   * @returns {string}
   */
  describe() {
    return "interactive";
  }
}

module.exports = { InteractiveExecutor };
