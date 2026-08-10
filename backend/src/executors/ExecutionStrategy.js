// ============================================================
// ExecutionStrategy.js  —  Abstract base class (interface contract)
//
// PURPOSE
// ────────────────────────────────────────────────────────────
// Defines the contract that every executor must implement.
// JavaScript has no native `interface` keyword, so we use a
// base class whose methods throw if not overridden — the same
// pattern used by abstract classes in typed languages.
//
// SOLID MAPPING
// ────────────────────────────────────────────────────────────
//  Open/Closed  — ExecutionManager is open for extension (new
//                 executors) without modification of existing code.
//  Liskov Sub.  — Any executor can replace any other because they
//                 all honour this same method signature.
//  Interface Seg— Only two methods are required; executors are not
//                 forced to implement anything they do not need.
//  Dependency I — Callers depend on this abstraction, not on
//                 BatchExecutor or InteractiveExecutor directly.
//
// ADDING A NEW EXECUTOR
// ────────────────────────────────────────────────────────────
//  1. Create  src/executors/MyExecutor.js
//  2. Extend  ExecutionStrategy
//  3. Override execute() and describe()
//  4. Register it in  ExecutorFactory.js
//  5. Done — no other file needs to change.
// ============================================================

class ExecutionStrategy {
  /**
   * execute()
   *
   * Launches the code execution for the given request context.
   * Must return { child, promise } so ExecutionManager can track
   * the process and promise lifecycle.
   *
   * @param {object}       context
   * @param {string}       context.code       — source code string
   * @param {string}       context.language   — language id ("python", etc.)
   * @param {string}       [context.stdin]    — pre-loaded stdin (batch only)
   * @param {string}       context.socketId   — owner socket id
   * @param {string|null}  [context.roomId]   — collaborative room id
   *
   * @returns {{ child: ChildProcess|null, promise: Promise<ExecutionResult> }}
   */
  execute(context) {  // eslint-disable-line no-unused-vars
    throw new Error(
      `[ExecutionStrategy] execute() must be implemented by subclass "${this.constructor.name}".`
    );
  }

  /**
   * describe()
   *
   * Returns a short human-readable name for this strategy.
   * Used in logs and the /health endpoint to identify which
   * executor produced a session.
   *
   * @returns {string}
   */
  describe() {
    throw new Error(
      `[ExecutionStrategy] describe() must be implemented by subclass "${this.constructor.name}".`
    );
  }
}

module.exports = { ExecutionStrategy };
