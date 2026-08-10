// ============================================================
// geminiService.js — Centralized Google Gemini AI wrapper
// Uses the official @google/genai SDK (gemini-2.5-flash)
// ============================================================

const { GoogleGenAI } = require("@google/genai");

const MODEL_ID = "gemini-2.5-flash";

// Singleton client — created lazily so startup never fails if key is missing
let _client = null;

function getClient() {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey || apiKey.trim() === "" || apiKey.includes("xxxxxxx")) {
    return null;
  }

  if (!_client) {
    _client = new GoogleGenAI({ apiKey: apiKey.trim() });
  }

  return _client;
}

// Reset client (useful if key changes at runtime / in tests)
function resetClient() {
  _client = null;
}

// ── Core generate helper ───────────────────────────────────────
/**
 * Send a prompt to Gemini 2.5 Flash and return the text response.
 * Returns null if the API key is missing or if Gemini returns an error.
 *
 * @param {string} prompt   - Full prompt text to send
 * @param {number} maxTokens - Max output tokens (default 4096)
 * @returns {Promise<string|null>}
 */
async function generate(prompt, maxTokens = 4096) {
  const client = getClient();

  if (!client) {
    console.warn("[Gemini] No valid API key — using offline fallback.");
    return null;
  }

  try {
    const response = await client.models.generateContent({
      model: MODEL_ID,
      contents: prompt,
      config: {
        maxOutputTokens: maxTokens,
        temperature: 0.25,
      },
    });

    const text = response.text;
    if (!text || text.trim() === "") {
      console.warn("[Gemini] Empty response received.");
      return null;
    }

    return text.trim();
  } catch (err) {
    // Surface specific error types for better logging
    if (err.message?.includes("API_KEY_INVALID") || err.message?.includes("401")) {
      console.error("[Gemini] Invalid API key. Check GEMINI_API_KEY in .env");
    } else if (err.message?.includes("QUOTA_EXCEEDED") || err.message?.includes("429")) {
      console.error("[Gemini] Quota exceeded. Try again later.");
    } else if (err.message?.includes("SAFETY")) {
      console.warn("[Gemini] Response blocked by safety filter.");
    } else {
      console.error("[Gemini] API error:", err.message);
    }
    return null;
  }
}

// ── Specialized: Explain Code ─────────────────────────────────
/**
 * Ask Gemini to explain a piece of code in natural language.
 * Returns a detailed explanation as plain text (no code fences).
 *
 * @param {string} code     - Code snippet to explain
 * @param {string} language - Programming language
 * @returns {Promise<{ explanation: string, source: "gemini"|"offline" }>}
 */
async function explainCode(code, language) {
  const prompt = `You are an expert ${language} programmer and technical educator.

Explain the following ${language} code clearly and thoroughly for a developer audience.

Structure your explanation as follows:
1. **What it does** — 2-3 sentence summary of the overall purpose
2. **How it works** — step-by-step breakdown of the key logic
3. **Key concepts** — explain any algorithms, data structures, or patterns used
4. **Time & Space Complexity** — if applicable
5. **Potential improvements** — 1-2 concrete suggestions

Be concise but complete. Use plain language. Do NOT include the code itself in the response.

Code:
\`\`\`${language}
${code}
\`\`\``;

  const raw = await generate(prompt, 2048);

  if (raw) {
    return { explanation: raw, source: "gemini" };
  }

  // Offline fallback
  return {
    explanation: offlineExplanation(code, language),
    source: "offline",
  };
}

// ── Specialized: Generate Code (all AI Pair actions) ──────────
/**
 * Generic code generation with a specific system instruction.
 * Returns the generated code as a string, or null to fall back.
 *
 * @param {string} systemInstruction
 * @param {string} userPrompt
 * @returns {Promise<string|null>}
 */
async function generateCode(systemInstruction, userPrompt) {
  const prompt = `${systemInstruction}

${userPrompt}`;
  return generate(prompt, 3072);
}

// ── Offline Fallback for Explain ──────────────────────────────
function offlineExplanation(code, language) {
  const lines = code.split("\n").filter((l) => l.trim()).length;
  const funcs = [...code.matchAll(/(?:function|def|const\s+\w+\s*=\s*(?:async\s*)?\(|public\s+\w+\s+\w+\s*\()/g)].length;
  const loops = (code.match(/\b(for|while|forEach|map|filter|reduce)\b/g) || []).length;
  const conditions = (code.match(/\bif\b/g) || []).length;
  const hasRecursion = code.includes("return") && funcs > 0;

  return [
    `**Analysis of your ${language} code** (${lines} non-empty lines)`,
    "",
    "**What it does**",
    `This code contains ${funcs} function(s), ${loops} loop(s), and ${conditions} conditional branch(es).`,
    "",
    "**Structure detected**",
    funcs > 0 ? `- ${funcs} function definition(s) found` : "- No named functions detected",
    loops > 0 ? `- ${loops} iteration construct(s) detected` : "- No loops found (possibly uses built-in methods)",
    conditions > 0 ? `- ${conditions} conditional check(s)` : "- No conditionals detected",
    hasRecursion ? "- Pattern suggests recursive logic" : "",
    "",
    "**Note**",
    "For a full AI-powered explanation with complexity analysis, ensure your Gemini API key is configured correctly in the backend `.env` file.",
  ]
    .filter((l) => l !== null)
    .join("\n");
}

// ── Specialized: Structured Doc Analysis for PDF Generation ───
/**
 * Ask Gemini for a JSON breakdown for downloadable PDF docs:
 * - summary, timeComplexity, spaceComplexity, improvements array
 */
async function generateDocAnalysis(code, language) {
  const prompt = `You are a senior software architect. Analyze the provided ${language} code and return a JSON object with documentation details.

Respond ONLY with raw JSON. Do NOT include markdown code blocks, backticks, or extra text.

Required JSON format:
{
  "summary": "Detailed summary of what the code does, its purpose, and architectural approach.",
  "timeComplexity": "O(...) - brief justification",
  "spaceComplexity": "O(...) - brief justification",
  "improvements": [
    "Improvement point 1 regarding performance, safety, or readability.",
    "Improvement point 2 regarding edge cases or code structure.",
    "Improvement point 3 regarding best practices."
  ]
}

Code:
\`\`\`${language}
${code}
\`\`\``;

  const raw = await generate(prompt, 2048);
  if (raw) {
    try {
      const cleanJson = stripCodeFences(raw);
      const parsed = JSON.parse(cleanJson);
      if (parsed.summary && parsed.timeComplexity && parsed.spaceComplexity) {
        return { ...parsed, source: "gemini" };
      }
    } catch (e) {
      console.warn("[Gemini] Failed to parse JSON doc analysis, using fallback:", e.message);
    }
  }

  // Offline Fallback
  const funcs = [...code.matchAll(/(?:function|def|const\s+\w+\s*=\s*(?:async\s*)?\(|public\s+\w+\s+\w+\s*\()/g)].length;
  const loops = (code.match(/\b(for|while|forEach|map|filter)\b/g) || []).length;

  return {
    summary: `This ${language} file contains ${funcs} function definition(s) and ${loops} loop(s). It performs data processing and logical operations structured for execution.`,
    timeComplexity: loops > 1 ? "O(N^2) - Contains nested loop iterations" : loops === 1 ? "O(N) - Linear traversal over data structure" : "O(1) - Constant time execution",
    spaceComplexity: "O(1) - Auxiliary space used by local variables",
    improvements: [
      "Add explicit input validation and null checks for function arguments.",
      "Consider extracting inline logic into modular, single-responsibility helper functions.",
      "Ensure proper error handling with try-catch blocks or custom exceptions."
    ],
    source: "offline"
  };
}

// Strip markdown code fences from Gemini output
function stripCodeFences(text) {
  if (!text) return text;
  return text
    .replace(/^```[\w]*\r?\n?/m, "")
    .replace(/\r?\n?```$/m, "")
    .trim();
}

module.exports = { generate, generateCode, explainCode, generateDocAnalysis, stripCodeFences, resetClient };

