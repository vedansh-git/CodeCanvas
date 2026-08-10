// ============================================================
// aiPair.js — AI Pair Programmer Engine
// All Gemini calls now go through geminiService (@google/genai SDK)
// ============================================================

const { generateCode, stripCodeFences } = require("./geminiService");

// ── Action system prompts ──────────────────────────────────────
const ACTION_PROMPTS = {
  "complete-function":
    "You are an expert programmer and code completion engine. Complete any incomplete/stub functions in the given code. Return ONLY the completed code with NO explanations, NO markdown fences, and NO extra text. The implementation must be correct, handle edge cases, and be production-quality.",

  "explain-code":
    "You are an expert programmer. Explain the provided code by adding clear, concise inline comments above each significant block, function, and logic branch. Return the FULL code with comments added. NO markdown fences, NO explanation text outside the code.",

  "fix-bugs":
    "You are an expert debugger. Identify and fix ALL bugs, logic errors, off-by-one errors, null-pointer issues, and type mismatches in the code. Return ONLY the corrected code with NO explanations, NO markdown fences. If no bugs found, return code unchanged.",

  "optimize-code":
    "You are a performance optimization expert. Optimize this code for the best time and space complexity. Use hash maps, two pointers, memoization, or other efficient patterns as appropriate. Return ONLY the optimized code with NO explanations, NO markdown fences.",

  "generate-tests":
    "You are a testing expert. Generate comprehensive unit tests for the given code. Include: happy path, edge cases (empty, null, single element, large input), error cases. Return ONLY the test code with NO markdown fences.",

  "add-comments":
    "You are a documentation expert. Add clear, helpful comments throughout the code. Use JSDoc/docstrings for functions. Add inline comments explaining WHY (not just WHAT). Return the FULL code with comments — NO markdown fences.",

  "refactor-code":
    "You are a clean-code expert. Refactor this code to maximize readability, maintainability, and adherence to best practices: meaningful variable names, extract helper functions, remove duplication, use modern language features. Return ONLY the refactored code — NO explanations, NO markdown fences. Preserve all functionality.",

  "convert-language":
    "You are a polyglot programmer. Convert this code to the specified target language using idiomatic constructs, proper naming conventions, and standard libraries of the target language. Return ONLY the converted code — NO explanations, NO markdown fences.",

  "generate-docs":
    "You are a documentation expert. Generate comprehensive documentation as a comment block at the very top of the file. Include: description, all function signatures with @param/@returns, time & space complexity, usage examples, and any important notes. Return the original code with documentation prepended — NO markdown fences.",
};

// ── Smart Offline Fallbacks ────────────────────────────────────
function offlineFallback(action, code, selectedCode, language) {
  const target = selectedCode || code;
  const isPy   = language === "python";
  const cmtS   = isPy ? "# " : "// ";
  const blockS = isPy ? '"""' : "/**";
  const blockE = isPy ? '"""' : " */";

  switch (action) {
    case "add-comments": {
      const commented = target.split("\n").map((line) => {
        const t = line.trim();
        if (!t) return line;
        if (t.startsWith("function ") || t.startsWith("def ") || t.startsWith("async function") ||
            (t.startsWith("const ") && t.includes("=>"))) {
          const name = t.match(/(?:function|def)\s+(\w+)/)?.[1] || "handler";
          return `${cmtS}${name}: handles the core logic\n${line}`;
        }
        if (t.startsWith("for ") || t.startsWith("while ") || t.startsWith("forEach")) {
          return `${cmtS}Iterate through each element\n${line}`;
        }
        if (t.startsWith("if ") || t.startsWith("else")) {
          return `${cmtS}Conditional check\n${line}`;
        }
        if (t.startsWith("return ")) {
          return `${cmtS}Return final result\n${line}`;
        }
        return line;
      });
      const result = selectedCode ? code.replace(selectedCode, commented.join("\n")) : commented.join("\n");
      return { result, explanation: "Added comments to your code. (Add Gemini API key for AI-generated contextual comments)" };
    }

    case "explain-code": {
      const funcMatches = [...target.matchAll(/(?:function|def)\s+(\w+)/g)].map((m) => m[1]);
      const loopCount   = (target.match(/\b(for|while|forEach|map|filter)\b/g) || []).length;
      const ifCount     = (target.match(/\bif\b/g) || []).length;
      const block = `${blockS}\n * CODE ANALYSIS (offline — configure Gemini API key for full AI explanation)\n * ─────────────────────────────────────────────────────────────\n * Functions: ${funcMatches.join(", ") || "none"}\n * Loops: ${loopCount}\n * Conditionals: ${ifCount}\n * Language: ${language}\n${blockE}\n`;
      const result = selectedCode ? code.replace(selectedCode, block + selectedCode) : block + code;
      return { result, explanation: "Added basic analysis. Add Gemini API key for full code explanation." };
    }

    case "generate-docs": {
      const funcMatch = target.match(/(?:function|def|public\s+\w+)\s+(\w+)\s*\(([^)]*)\)/);
      const funcName  = funcMatch?.[1] || "module";
      const params    = (funcMatch?.[2] || "").split(",").map((p) => p.trim()).filter(Boolean);
      const paramDocs = params.map((p) => ` * @param {any} ${p} - TODO: describe`).join("\n");
      const docs = isPy
        ? `"""\n${funcName} - TODO: Add description\n\nArgs:\n${params.map((p) => `    ${p}: TODO`).join("\n") || "    None"}\n\nReturns:\n    TODO: describe return value\n"""\n`
        : `/**\n * @function ${funcName}\n * @description TODO: Add description\n${paramDocs}\n * @returns {any} TODO: describe return value\n * @example\n * const result = ${funcName}(${params.join(", ")});\n */\n`;
      const result = selectedCode ? code.replace(selectedCode, docs + selectedCode) : docs + code;
      return { result, explanation: "Generated documentation template. Add Gemini API key for AI-written docs." };
    }

    case "generate-tests": {
      const funcMatch = target.match(/(?:function|def|const)\s+(\w+)/);
      const funcName  = funcMatch?.[1] || "myFunction";
      const testCode  = isPy
        ? `import unittest\n\nclass Test${funcName[0].toUpperCase() + funcName.slice(1)}(unittest.TestCase):\n\n    def test_basic_case(self):\n        result = ${funcName}()\n        self.assertIsNotNone(result)\n\n    def test_edge_case_empty(self):\n        pass  # TODO: test empty input\n\nif __name__ == '__main__':\n    unittest.main()\n`
        : `describe('${funcName}', () => {\n  test('returns expected result for basic input', () => {\n    const result = ${funcName}();\n    expect(result).toBeDefined();\n  });\n\n  test('handles empty input', () => {\n    expect(() => ${funcName}(null)).not.toThrow();\n  });\n\n  test('handles edge cases', () => {\n    // TODO: Add assertions based on function signature\n  });\n});\n`;
      return { result: testCode, explanation: "Generated unit test template. Add Gemini API key for tests tailored to your logic." };
    }

    case "fix-bugs":
      return { result: `${cmtS}Bug Fix (Gemini API needed for automatic detection)\n${cmtS}Checklist: bounds, null checks, return paths, === vs ==\n\n${code}`, explanation: "Added bug-check checklist. Add Gemini API key for automatic bug detection." };

    case "optimize-code": {
      const nested = (code.match(/\bfor\b/g) || []).length >= 2;
      return { result: `${cmtS}Optimization Suggestions\n${nested ? `${cmtS}  ⚡ Nested loops detected — consider a HashMap\n` : ""}${cmtS}  ⚡ Use Map/Set for O(1) lookup\n${cmtS}  ⚡ Consider memoization for repeated calls\n\n${code}`, explanation: "Added optimization hints. Add Gemini API key for automatic optimization." };
    }

    case "refactor-code":
      return { result: `${cmtS}Refactoring Notes (Gemini API needed for automatic refactoring)\n${cmtS}  ♻️  Extract repeated logic into helpers\n${cmtS}  ♻️  Use descriptive variable names\n${cmtS}  ♻️  Prefer const over let where possible\n\n${code}`, explanation: "Added refactoring notes. Add Gemini API key for automatic refactoring." };

    case "complete-function":
      return { result: `${cmtS}Function completion requires Gemini API key.\n\n${code}`, explanation: "Function completion requires Gemini API." };

    case "convert-language":
      return { result: `${cmtS}Language conversion requires Gemini API key.\n${cmtS}Original ${language} code preserved below:\n\n${code}`, explanation: "Language conversion requires Gemini API." };

    default:
      return { result: code, explanation: "Action requires Gemini API configuration." };
  }
}

function getActionLabel(action) {
  const labels = {
    "complete-function": "Function completion",
    "explain-code":      "Code explanation",
    "fix-bugs":          "Bug fix",
    "optimize-code":     "Optimization",
    "generate-tests":    "Test generation",
    "add-comments":      "Comment generation",
    "refactor-code":     "Refactoring",
    "convert-language":  "Language conversion",
    "generate-docs":     "Documentation generation",
  };
  return labels[action] || action;
}

// ── Main entry point ───────────────────────────────────────────
async function generate({ action, code, selectedCode, language, targetLanguage }) {
  if (!ACTION_PROMPTS[action]) {
    return { result: code, explanation: "Unknown AI action." };
  }

  const target = selectedCode || code;

  // Build user prompt
  let userPrompt = `Language: ${language}\n\n`;
  if (action === "convert-language") {
    userPrompt += `Convert FROM ${language} TO ${targetLanguage || "Python"}.\n\n`;
  }
  if (selectedCode) {
    userPrompt += `Full file:\n\`\`\`${language}\n${code}\n\`\`\`\n\nSelected portion to work on:\n\`\`\`${language}\n${selectedCode}\n\`\`\``;
  } else {
    userPrompt += `Code:\n\`\`\`${language}\n${code}\n\`\`\``;
  }

  // Try Gemini via the SDK
  const raw = await generateCode(ACTION_PROMPTS[action] + "\n\n" + userPrompt);
  if (raw) {
    let result = stripCodeFences(raw);

    // For actions on selected code that modify only the selection, splice back into the full file
    const spliceActions = new Set(["explain-code", "add-comments", "generate-docs", "fix-bugs", "optimize-code", "refactor-code"]);
    if (selectedCode && spliceActions.has(action)) {
      result = code.replace(selectedCode, result);
    }
    return { result, explanation: `${getActionLabel(action)} complete.`, source: "gemini" };
  }

  // Smart offline fallback
  return offlineFallback(action, code, selectedCode, language);
}

module.exports = { generate };
