// ============================================================
// codeRunner.js — Local execution with proper stdin piping
//
// ARCHITECTURE NOTE
// -----------------
// This module exposes TWO public functions:
//
//   buildExecution(code, language, stdin)
//     → { child: ChildProcess|null, promise: Promise<result> }
//
//     Low-level primitive.  Sets up temp files, builds the shell
//     command, launches the process, and returns BOTH the raw
//     ChildProcess handle (so ExecutionManager can track/kill it)
//     AND the promise that resolves when the process exits.
//
//   executeCode(code, language, stdin)
//     → Promise<result>
//
//     Thin wrapper around buildExecution() that discards the child
//     handle.  Used by the stateless REST endpoint (/api/execute)
//     which does not need process tracking.
//
// Socket-based interactive execution (coming later) should call
// buildExecution() and hand the result to ExecutionManager.
// ============================================================

const { exec }     = require("child_process");
const { execSync } = require("child_process");
const fs           = require("fs");
const path         = require("path");
const os           = require("os");

// ── Language → Judge0 ID mapping (kept for reference / future use) ──
const LANGUAGE_IDS = {
  javascript: 63, typescript: 74, python: 71,
  java: 62, cpp: 54, c: 50, go: 60, rust: 73,
};

// ── Python command detection ──────────────────────────────────
// Different OSes / installs surface Python under different names.
function getPythonCmd() {
  const cmds = ["python", "python3", "py"];
  for (const cmd of cmds) {
    try {
      execSync(`${cmd} --version`, { stdio: "ignore" });
      return cmd;
    } catch (_) {}
  }
  return null;
}

const PYTHON_CMD = getPythonCmd();
console.log(`[Init] Python command: ${PYTHON_CMD || "NOT FOUND"}`);

// ── buildRunCommand() — shared language→command helper ────────
// Translates a language name into:
//   • the absolute path of the temp source file to write
//   • the shell command string needed to compile + run it
//   • the (possibly modified) source code (e.g. Java class rename)
//
// Exported so InteractiveExecutor can reuse it without duplicating
// the language-to-command mapping logic.
//
// Returns earlyResult when the language is unsupported or a required
// runtime is missing — callers must return that immediately.
//
// @param {string} language
// @param {string} code
// @param {number} timestamp   - Unique suffix for temp file names
// @returns {{ filePath, runCommand, finalCode, earlyResult? }}
function buildRunCommand(language, code, timestamp) {
  const tmpDir    = os.tmpdir();
  let filePath, runCommand;
  let finalCode = code;

  if (language === "javascript") {
    filePath   = path.join(tmpDir, `code_${timestamp}.js`);
    runCommand = `node "${filePath}"`;

  } else if (language === "python") {
    if (!PYTHON_CMD) {
      return {
        filePath: null, runCommand: null, finalCode: null,
        earlyResult: {
          stdout: "",
          stderr:
            "Python is not installed.\n\n" +
            "Download from https://python.org\n" +
            "During install: check 'Add Python to PATH'\n" +
            "Then restart VS Code.",
          status: { id: 4, description: "Python Not Found" },
          time: null, memory: null,
        },
      };
    }
    filePath   = path.join(tmpDir, `code_${timestamp}.py`);
    runCommand = `${PYTHON_CMD} "${filePath}"`;

  } else if (language === "java") {
    const javaDir = path.join(tmpDir, `java_${timestamp}`);
    fs.mkdirSync(javaDir, { recursive: true });
    filePath   = path.join(javaDir, "Main.java");
    finalCode  = code.replace(/public\s+class\s+\w+/g, "public class Main");
    runCommand = `javac "${filePath}" && java -cp "${javaDir}" Main`;

  } else if (language === "cpp") {
    filePath   = path.join(tmpDir, `code_${timestamp}.cpp`);
    const outFile = path.join(tmpDir, `code_${timestamp}.exe`);
    runCommand = `g++ "${filePath}" -o "${outFile}" && "${outFile}"`;

  } else if (language === "c") {
    filePath   = path.join(tmpDir, `code_${timestamp}.c`);
    const outFile = path.join(tmpDir, `code_${timestamp}.exe`);
    runCommand = `gcc "${filePath}" -o "${outFile}" && "${outFile}"`;

  } else if (language === "go") {
    filePath   = path.join(tmpDir, `code_${timestamp}.go`);
    runCommand = `go run "${filePath}"`;

  } else if (language === "rust") {
    filePath   = path.join(tmpDir, `code_${timestamp}.rs`);
    const outFile = path.join(tmpDir, `code_${timestamp}.exe`);
    runCommand = `rustc "${filePath}" -o "${outFile}" && "${outFile}"`;

  } else {
    return {
      filePath: null, runCommand: null, finalCode: null,
      earlyResult: {
        stdout: "", stderr: `Unsupported language: ${language}`,
        status: { id: 4, description: "Error" }, time: null, memory: null,
      },
    };
  }

  return { filePath, runCommand, finalCode };
}

// ── buildExecution() — primary public primitive ───────────────
/**
 * Prepares temp files, builds the shell command, launches the
 * child process, and returns BOTH the ChildProcess handle and a
 * Promise that resolves with the execution result.
 *
 * Callers that need process-level control (ExecutionManager)
 * should use this function so they can store the child handle.
 *
 * @param {string} code
 * @param {string} language
 * @param {string} [stdin=""]
 *
 * @returns {{ child: ChildProcess|null, promise: Promise<object> }}
 *   child   — the raw ChildProcess.  null for early-exit cases
 *             (unsupported language, missing runtime).
 *   promise — resolves to { stdout, stderr, status, time, memory }.
 */
function buildExecution(code, language, stdin = "") {
  const tmpDir    = os.tmpdir();
  const timestamp = Date.now();

  // ── Build the run command for this language ────────────────
  const { filePath, runCommand, finalCode, earlyResult } =
    buildRunCommand(language, code, timestamp);

  // If _buildRunCommand detected an unsatisfiable pre-condition
  // (missing runtime, unsupported language) return immediately
  // with a null child — no process to track.
  if (earlyResult) {
    return { child: null, promise: Promise.resolve(earlyResult) };
  }

  // ── Write source to temp file ──────────────────────────────
  fs.writeFileSync(filePath, finalCode, "utf8");

  // ── Write stdin to temp file and use shell redirection ─────
  // We write stdin to a separate file and pass it via `< stdinFile`
  // instead of using child.stdin.write() to avoid timing/buffering
  // issues in batch mode.
  const stdinFile  = path.join(tmpDir, `stdin_${timestamp}.txt`);
  fs.writeFileSync(stdinFile, stdin || "", "utf8");

  // Final shell command: run the program with stdin pre-piped.
  const fullCommand = `${runCommand} < "${stdinFile}"`;

  console.log(`[Exec] Language: ${language}`);
  console.log(`[Exec] Stdin:    "${stdin}"`);
  console.log(`[Exec] Command:  ${fullCommand}`);

  // ── Launch child process ───────────────────────────────────
  // child is assigned synchronously inside the Promise constructor
  // callback so it is available to callers before the promise settles.
  let child;

  const promise = new Promise((resolve) => {
    const start = Date.now();

    child = exec(
      fullCommand,
      {
        timeout:   10_000,          // 10 second hard limit (batch mode)
        maxBuffer: 1024 * 1024,     // 1 MB output cap
        // cmd.exe on Windows supports < redirection; /bin/sh on POSIX
        shell: process.platform === "win32" ? "cmd.exe" : "/bin/sh",
      },
      (error, stdout, stderr) => {
        const elapsed = ((Date.now() - start) / 1000).toFixed(2);

        // ── Cleanup temp files ─────────────────────────────
        try { fs.unlinkSync(filePath);  } catch (_) {}
        try { fs.unlinkSync(stdinFile); } catch (_) {}

        console.log(`[Exec] Done in ${elapsed}s`);
        console.log(`[Exec] stdout: "${stdout.slice(0, 100)}"`);
        console.log(`[Exec] stderr: "${stderr.slice(0, 100)}"`);

        // ── Time limit exceeded ────────────────────────────
        if (error && error.killed) {
          return resolve({
            stdout: stdout || "",
            stderr:
              "⏱ Time Limit Exceeded (10s)\n\n" +
              "Make sure your stdin input matches what your program expects.",
            status: { id: 5, description: "Time Limit Exceeded" },
            time: elapsed, memory: null,
          });
        }

        // ── Normal exit ────────────────────────────────────
        resolve({
          stdout: stdout || "",
          stderr: stderr || "",
          status: {
            id:          (error && !stdout) ? 4 : 3,
            description: (error && !stdout) ? "Runtime Error" : "Accepted",
          },
          time: elapsed,
          memory: null,
        });
      }
    );
  });

  // child is now synchronously assigned (exec() is sync in setup).
  return { child, promise };
}

// ── executeCode() — convenience wrapper for batch REST mode ───
/**
 * Stateless wrapper around buildExecution().
 * Discards the ChildProcess handle — suitable only for the HTTP
 * REST endpoint that does not need to track or cancel the process.
 *
 * Behaviour is IDENTICAL to the original executeCode() so the
 * REST /api/execute endpoint requires zero changes.
 *
 * @param {string} code
 * @param {string} language
 * @param {string} [stdin=""]
 * @returns {Promise<object>}  Resolves to { stdout, stderr, status, time, memory }
 */
async function executeCode(code, language, stdin = "") {
  const { promise } = buildExecution(code, language, stdin);
  return promise;
}

// ── Exports ───────────────────────────────────────────────────
// buildRunCommand is exported so InteractiveExecutor can reuse the
// language→command mapping without duplicating it.
module.exports = { executeCode, buildExecution, buildRunCommand, LANGUAGE_IDS };