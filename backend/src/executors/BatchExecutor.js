// ============================================================
// BatchExecutor.js  —  Concrete strategy for batch (one-shot) execution
//
// PURPOSE
// ────────────────────────────────────────────────────────────
// Wraps the existing buildExecution() function from codeRunner.js.
// This is the ONLY place in the system that knows about batch mode
// mechanics (temp files, shell < redirection, single-shot exec).
//
// BEHAVIOUR (identical to original codeRunner.executeCode)
// ────────────────────────────────────────────────────────────
//  • Accepts code + language + stdin as a single context object.
//  • Writes code and stdin to OS temp files.
//  • Runs the process with shell < redirection (all stdin pre-loaded).
//  • Returns { child, promise } so ExecutionManager can track the
//    process and clean it up if the socket disconnects mid-run.
//  • The promise resolves to { stdout, stderr, status, time, memory }.
//
// WHY IT IS A SEPARATE CLASS
// ────────────────────────────────────────────────────────────
//  Previously codeRunner.js was called directly from server.js and
//  ExecutionManager received the result externally.  Now:
//    • Batch concerns (temp files, 10 s timeout, < redirect) live HERE.
//    • Interactive concerns (spawn, streaming, stdin pipe) will live in
//      InteractiveExecutor.js — zero changes needed in this file.
//    • ExecutionService does not know HOW execution happens; it only
//      calls execute() and registers the result.
// ============================================================

const { ExecutionStrategy } = require("./ExecutionStrategy");
const { buildExecution }    = require("../codeRunner");

class BatchExecutor extends ExecutionStrategy {
  /**
   * execute()
   *
   * Delegates directly to buildExecution() which:
   *   1. Builds the temp file path and shell command for the language.
   *   2. Writes code + stdin to temp files.
   *   3. Spawns the process via child_process.exec with a 10 s timeout.
   *   4. Returns { child, promise } synchronously (child is set inside
   *      the Promise constructor before the first tick).
   *
   * The returned child handle lets ExecutionManager kill the process
   * on disconnect or timeout, even in batch mode.
   *
   * @param {object} context
   * @param {string} context.code
   * @param {string} context.language
   * @param {string} [context.stdin=""]
   * @returns {{ child: ChildProcess|null, promise: Promise<object> }}
   */
  execute(context) {
    const { code, language, stdin = "" } = context;

    // buildExecution() already handles:
    //   • Early-exit for unsupported languages / missing runtimes
    //     (returns { child: null, promise: Promise.resolve(errorResult) })
    //   • Temp file write, shell command assembly, exec() launch
    //   • Temp file cleanup on process exit
    //   • 10 s exec timeout detection
    return buildExecution(code, language, stdin);
  }

  /**
   * describe()
   *
   * Identifies this executor in logs and health snapshots.
   * @returns {string}
   */
  describe() {
    return "batch";
  }
}

module.exports = { BatchExecutor };
