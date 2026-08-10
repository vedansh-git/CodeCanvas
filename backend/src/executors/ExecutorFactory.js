// ============================================================
// ExecutorFactory.js  —  Maps execution mode → strategy instance
//
// PURPOSE
// ────────────────────────────────────────────────────────────
// Centralises the knowledge of which executor handles which mode.
// Callers (ExecutionService) ask the factory for an executor by
// name and receive a fully-constructed strategy object.
//
// WHY A FACTORY INSTEAD OF if/else IN THE CALLER
// ────────────────────────────────────────────────────────────
// Without a factory, ExecutionService would contain:
//
//   if (mode === "batch")       return new BatchExecutor();
//   else if (mode === "interactive") return new InteractiveExecutor();
//   else throw ...
//
// That couples ExecutionService to every concrete executor class.
// The factory breaks that coupling:
//   • ExecutionService only imports ExecutorFactory.
//   • Adding a new mode ("sandboxed", "wasm", …) means adding one
//     line to REGISTRY — zero changes in ExecutionService.
//   • The factory validates the mode and throws a descriptive error
//     early, so bad mode strings are caught at request time.
//
// SINGLETON INSTANCES
// ────────────────────────────────────────────────────────────
// Both executors are stateless (no instance fields), so a single
// shared instance per mode is safe and avoids repeated allocations.
// ============================================================

const { BatchExecutor }       = require("./BatchExecutor");
const { InteractiveExecutor } = require("./InteractiveExecutor");

// ── Execution mode constants ──────────────────────────────────
// Export these so callers never use magic strings.
const EXECUTION_MODES = Object.freeze({
  BATCH:       "batch",
  INTERACTIVE: "interactive",
});

// ── Strategy registry ─────────────────────────────────────────
// mode string → singleton executor instance
// To add a new mode: add one entry here.  Nothing else changes.
const REGISTRY = new Map([
  [EXECUTION_MODES.BATCH,       new BatchExecutor()],
  [EXECUTION_MODES.INTERACTIVE, new InteractiveExecutor()],
]);

// ─────────────────────────────────────────────────────────────

class ExecutorFactory {
  /**
   * getExecutor()
   *
   * Returns the executor registered for the given mode.
   * Throws immediately with a clear error if the mode is unknown
   * so bad requests are rejected before any process is spawned.
   *
   * @param {string} mode — one of EXECUTION_MODES values.
   * @returns {ExecutionStrategy}
   * @throws {Error} if mode is not registered.
   */
  static getExecutor(mode) {
    const executor = REGISTRY.get(mode);
    if (!executor) {
      throw new Error(
        `[ExecutorFactory] Unknown execution mode: "${mode}". ` +
        `Valid modes: ${Array.from(REGISTRY.keys()).join(", ")}.`
      );
    }
    return executor;
  }

  /**
   * listModes()
   *
   * Returns all registered mode strings.
   * Useful for validation middleware or health-check endpoints.
   *
   * @returns {string[]}
   */
  static listModes() {
    return Array.from(REGISTRY.keys());
  }
}

module.exports = { ExecutorFactory, EXECUTION_MODES };
