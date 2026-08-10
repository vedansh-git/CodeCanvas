// ============================================================
// aiInterviewer.js — AI Placement Technical Interviewer Engine
// ============================================================



// Curated Placement DSA Questions tagged with LeetCode/GFG source & Companies
const INTERVIEW_QUESTIONS = [
  {
    id: "ds-1",
    title: "Reverse a Singly Linked List",
    difficulty: "Easy",
    category: "Linked Lists",
    source: "LeetCode #206 / GeeksforGeeks",
    companies: ["Amazon", "Microsoft", "Google", "Meta", "Flipkart"],
    description:
      "Given the head of a singly linked list, reverse the list, and return the reversed list.\n\nInput format: An array representing the linked list nodes.\nOutput format: The reversed list array.",
    examples: [
      { input: "[1, 2, 3, 4, 5]", output: "[5, 4, 3, 2, 1]" },
      { input: "[1, 2]", output: "[2, 1]" },
    ],
    optimalTimeComplexity: "O(N)",
    optimalSpaceComplexity: "O(1)",
    hints: [
      "Keep track of three pointers: prev, current, and next.",
      "Initialize prev as null and current as head.",
      "Iterate through the list reversing current.next to point to prev.",
    ],
    starterCode: {
      javascript: `// Function to reverse a linked list
function reverseList(head) {
  let prev = null;
  let curr = head;
  while (curr) {
    let nextTemp = curr.next;
    curr.next = prev;
    prev = curr;
    curr = nextTemp;
  }
  return prev;
}`,
      python: `# Definition for singly-linked list node.
class ListNode:
    def __init__(self, val=0, next=None):
        self.val = val
        self.next = next

def reverseList(head):
    prev = None
    curr = head
    while curr:
        nxt = curr.next
        curr.next = prev
        prev = curr
        curr = nxt
    return prev`,
      java: `public class Solution {
    public ListNode reverseList(ListNode head) {
        ListNode prev = null;
        ListNode curr = head;
        while (curr != null) {
            ListNode nextTemp = curr.next;
            curr.next = prev;
            prev = curr;
            curr = nextTemp;
        }
        return prev;
    }
}`,
      cpp: `struct ListNode {
    int val;
    ListNode *next;
    ListNode(int x) : val(x), next(nullptr) {}
};

class Solution {
public:
    ListNode* reverseList(ListNode* head) {
        ListNode* prev = nullptr;
        ListNode* curr = head;
        while (curr != nullptr) {
            ListNode* nextTemp = curr->next;
            curr->next = prev;
            prev = curr;
            curr = nextTemp;
        }
        return prev;
    }
};`,
    },
  },
  {
    id: "ds-2",
    title: "Two Sum",
    difficulty: "Easy",
    category: "Arrays & Hashing",
    source: "LeetCode #1 / GeeksforGeeks",
    companies: ["Amazon", "Google", "Apple", "Adobe", "Uber"],
    description:
      "Given an array of integers `nums` and an integer `target`, return indices of the two numbers such that they add up to target.\n\nYou may assume each input would have exactly one solution, and you may not use the same element twice.",
    examples: [
      { input: "nums = [2, 7, 11, 15], target = 9", output: "[0, 1]" },
      { input: "nums = [3, 2, 4], target = 6", output: "[1, 2]" },
    ],
    optimalTimeComplexity: "O(N)",
    optimalSpaceComplexity: "O(N)",
    hints: [
      "Can we do this in a single pass using a Hash Map?",
      "For each number x, check if (target - x) is already present in the map.",
    ],
    starterCode: {
      javascript: `function twoSum(nums, target) {
  const map = new Map();
  for (let i = 0; i < nums.length; i++) {
    const diff = target - nums[i];
    if (map.has(diff)) {
      return [map.get(diff), i];
    }
    map.set(nums[i], i);
  }
  return [];
}`,
      python: `def twoSum(nums, target):
    seen = {}
    for i, num in enumerate(nums):
        diff = target - num
        if diff in seen:
            return [seen[diff], i]
        seen[num] = i
    return []`,
      java: `import java.util.HashMap;

public class Solution {
    public int[] twoSum(int[] nums, int target) {
        HashMap<Integer, Integer> map = new HashMap<>();
        for (int i = 0; i < nums.length; i++) {
            int diff = target - nums[i];
            if (map.containsKey(diff)) {
                return new int[] { map.get(diff), i };
            }
            map.put(nums[i], i);
        }
        return new int[]{};
    }
}`,
      cpp: `#include <vector>
#include <unordered_map>
using namespace std;

class Solution {
public:
    vector<int> twoSum(vector<int>& nums, int target) {
        unordered_map<int, int> map;
        for (int i = 0; i < nums.size(); i++) {
            int diff = target - nums[i];
            if (map.count(diff)) {
                return {map[diff], i};
            }
            map[nums[i]] = i;
        }
        return {};
    }
};`,
    },
  },
  {
    id: "ds-3",
    title: "Valid Parentheses",
    difficulty: "Easy",
    category: "Stacks & Queues",
    source: "LeetCode #20 / GeeksforGeeks",
    companies: ["Microsoft", "Amazon", "Meta", "Google", "Goldman Sachs"],
    description:
      "Given a string `s` containing just the characters '(', ')', '{', '}', '[' and ']', determine if the input string is valid.\n\nAn input string is valid if open brackets are closed by the same type of brackets and in the correct order.",
    examples: [
      { input: 's = "()[]{}"', output: "true" },
      { input: 's = "(]"', output: "false" },
    ],
    optimalTimeComplexity: "O(N)",
    optimalSpaceComplexity: "O(N)",
    hints: [
      "Use a Stack data structure to keep track of opening brackets.",
      "When encountering a closing bracket, pop from the stack and verify it matches.",
    ],
    starterCode: {
      javascript: `function isValid(s) {
  const stack = [];
  const map = { ')': '(', '}': '{', ']': '[' };
  for (let char of s) {
    if (char in map) {
      if (stack.pop() !== map[char]) return false;
    } else {
      stack.push(char);
    }
  }
  return stack.length === 0;
}`,
      python: `def isValid(s):
    stack = []
    mapping = {")": "(", "}": "{", "]": "["}
    for char in s:
        if char in mapping:
            top = stack.pop() if stack else '#'
            if mapping[char] != top:
                return False
        else:
            stack.append(char)
    return not stack`,
      java: `import java.util.Stack;

public class Solution {
    public boolean isValid(String s) {
        Stack<Character> stack = new Stack<>();
        for (char c : s.toCharArray()) {
            if (c == '(') stack.push(')');
            else if (c == '{') stack.push('}');
            else if (c == '[') stack.push(']');
            else if (stack.isEmpty() || stack.pop() != c) return false;
        }
        return stack.isEmpty();
    }
}`,
      cpp: `#include <string>
#include <stack>
using namespace std;

class Solution {
public:
    bool isValid(string s) {
        stack<char> st;
        for (char c : s) {
            if (c == '(' || c == '{' || c == '[') st.push(c);
            else {
                if (st.empty()) return false;
                char top = st.top();
                st.pop();
                if ((c == ')' && top != '(') || (c == '}' && top != '{') || (c == ']' && top != '[')) return false;
            }
        }
        return st.empty();
    }
};`,
    },
  },
  {
    id: "ds-4",
    title: "Longest Substring Without Repeating Characters",
    difficulty: "Medium",
    category: "Sliding Window",
    source: "LeetCode #3 / GeeksforGeeks",
    companies: ["Amazon", "Google", "Meta", "Microsoft", "Paytm"],
    description:
      "Given a string `s`, find the length of the longest substring without repeating characters.",
    examples: [
      { input: 's = "abcabcbb"', output: "3  (Explanation: The answer is 'abc')" },
      { input: 's = "bbbbb"', output: "1  (Explanation: The answer is 'b')" },
    ],
    optimalTimeComplexity: "O(N)",
    optimalSpaceComplexity: "O(min(N, M))",
    hints: [
      "Use the Sliding Window technique with two pointers (left, right).",
      "Store character last-seen indices in a Hash Set or Map to jump left pointer.",
    ],
    starterCode: {
      javascript: `function lengthOfLongestSubstring(s) {
  let set = new Set();
  let left = 0;
  let maxLen = 0;
  for (let right = 0; right < s.length; right++) {
    while (set.has(s[right])) {
      set.delete(s[left]);
      left++;
    }
    set.add(s[right]);
    maxLen = Math.max(maxLen, right - left + 1);
  }
  return maxLen;
}`,
      python: `def lengthOfLongestSubstring(s):
    char_map = {}
    left = 0
    max_len = 0
    for right, char in enumerate(s):
        if char in char_map and char_map[char] >= left:
            left = char_map[char] + 1
        char_map[char] = right
        max_len = max(max_len, right - left + 1)
    return max_len`,
      java: `import java.util.HashSet;

public class Solution {
    public int lengthOfLongestSubstring(String s) {
        HashSet<Character> set = new HashSet<>();
        int left = 0, maxLen = 0;
        for (int right = 0; right < s.length(); right++) {
            while (set.contains(s.charAt(right))) {
                set.remove(s.charAt(left++));
            }
            set.add(s.charAt(right));
            maxLen = Math.max(maxLen, right - left + 1);
        }
        return maxLen;
    }
}`,
      cpp: `#include <string>
#include <unordered_set>
#include <algorithm>
using namespace std;

class Solution {
public:
    int lengthOfLongestSubstring(string s) {
        unordered_set<char> set;
        int left = 0, maxLen = 0;
        for (int right = 0; right < s.length(); right++) {
            while (set.count(s[right])) {
                set.erase(s[left++]);
            }
            set.insert(s[right]);
            maxLen = max(maxLen, right - left + 1);
        }
        return maxLen;
    }
};`,
    },
  },
];

// Helper: Call Gemini via the @google/genai SDK (same as aiPair.js / geminiService.js)
// Uses gemini-2.5-flash for higher quality responses.
const { GoogleGenAI } = require("@google/genai");

const GEMINI_MODEL = "gemini-2.5-flash";

let _geminiClient = null;
function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim() === "" || apiKey.includes("xxxxxxx")) {
    return null;
  }
  if (!_geminiClient) {
    _geminiClient = new GoogleGenAI({ apiKey: apiKey.trim() });
  }
  return _geminiClient;
}

/**
 * Call Gemini for a chat-style response (used for interview chat).
 * Combines system instruction + conversation history into a single prompt
 * because the SDK's simple generate works more reliably than multi-turn.
 */
async function callGeminiChat(systemInstruction, conversationTurns) {
  const client = getGeminiClient();
  if (!client) {
    console.warn("[AI Interviewer] No valid GEMINI_API_KEY — using offline fallback.");
    return null;
  }

  // Build a single prompt with system context + conversation history
  const historyText = conversationTurns
    .map((turn) => `${turn.role === "user" ? "Candidate" : "CodeMentor AI"}: ${turn.text}`)
    .join("\n\n");

  const fullPrompt = `${systemInstruction}\n\n--- CONVERSATION HISTORY ---\n${historyText}\n\n--- YOUR RESPONSE ---\nRespond as CodeMentor AI to the candidate's latest message above. Follow all behaviour rules in your system instruction.`;

  try {
    const response = await client.models.generateContent({
      model: GEMINI_MODEL,
      contents: fullPrompt,
      config: {
        maxOutputTokens: 2048,
        temperature: 0.7,
      },
    });

    const text = response.text;
    if (!text || text.trim() === "") {
      console.warn("[AI Interviewer] Empty Gemini chat response.");
      return null;
    }
    return text.trim();
  } catch (err) {
    console.error("[AI Interviewer] Gemini chat error:", err.message);
    return null;
  }
}

/**
 * Call Gemini for evaluation (returns JSON).
 * Uses higher token limit and lower temperature for structured output.
 */
async function callGeminiEvaluation(prompt) {
  const client = getGeminiClient();
  if (!client) {
    console.warn("[AI Interviewer] No valid GEMINI_API_KEY — using offline evaluation fallback.");
    return null;
  }

  try {
    const response = await client.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        maxOutputTokens: 4096,
        temperature: 0.3,
      },
    });

    const text = response.text;
    if (!text || text.trim() === "") {
      console.warn("[AI Interviewer] Empty Gemini evaluation response.");
      return null;
    }
    return text.trim();
  } catch (err) {
    console.error("[AI Interviewer] Gemini evaluation error:", err.message);
    return null;
  }
}

// ── Service Methods ─────────────────────────────────────────

function getRandomQuestion(difficulty = "Any") {
  let pool = INTERVIEW_QUESTIONS;
  if (difficulty !== "Any") {
    pool = INTERVIEW_QUESTIONS.filter((q) => q.difficulty.toLowerCase() === difficulty.toLowerCase());
    if (pool.length === 0) pool = INTERVIEW_QUESTIONS;
  }
  const idx = Math.floor(Math.random() * pool.length);
  return pool[idx];
}

function getQuestionById(id) {
  return INTERVIEW_QUESTIONS.find((q) => q.id === id) || INTERVIEW_QUESTIONS[0];
}

// ── Analyse code features for offline fallback ─────────────
function analyseCode(code, language) {
  const c = (code || "").trim();
  const cl = c.toLowerCase();

  const lineCount = c.split("\n").filter((l) => l.trim()).length;
  const isBlank = c.length < 15;

  // Data structures used
  const usesMap = cl.includes("map") || cl.includes("dict") || cl.includes("hashmap");
  const usesSet = cl.includes("set") || cl.includes("hashset");
  const usesStack = cl.includes("stack") || cl.includes(".push") || cl.includes(".pop");
  const usesArray = cl.includes("array") || cl.includes("arr") || cl.includes("list");

  // Control flow
  const forCount = (cl.match(/\bfor\b/g) || []).length;
  const whileCount = (cl.match(/\bwhile\b/g) || []).length;
  const ifCount = (cl.match(/\bif\b/g) || []).length;
  const recursion = cl.includes("return ") &&
    (cl.includes("reverseList(") || cl.includes("dfs(") || cl.includes("helper(") || cl.includes("solve("));

  // Complexity estimate
  let timeComplexity = "O(N)";
  let spaceComplexity = "O(1)";

  if (isBlank) { timeComplexity = "N/A"; spaceComplexity = "N/A"; }
  else if (forCount >= 2 || (forCount >= 1 && whileCount >= 1)) { timeComplexity = "O(N²)"; }
  else if (cl.includes("log") || cl.includes("mid") || cl.includes("binary")) { timeComplexity = "O(log N)"; }
  else if (recursion) { timeComplexity = "O(N)"; }

  if (usesMap || usesSet || usesArray) spaceComplexity = "O(N)";

  return {
    isBlank, lineCount, usesMap, usesSet, usesStack, forCount, whileCount, ifCount, recursion,
    timeComplexity, spaceComplexity,
    dataStructures: [usesMap && "HashMap", usesSet && "HashSet", usesStack && "Stack", usesArray && "Array"].filter(Boolean),
  };
}

// ── Smart Offline Chat Fallback ────────────────────────────
function offlineChatResponse(question, userMessage, code, history) {
  const analysis = analyseCode(code, "");
  const msg = (userMessage || "").toLowerCase();
  const lastAI = history.filter(h => h.sender === "ai").slice(-1)[0]?.text || "";

  // Detect intent
  const isHint = msg.includes("hint") || msg.includes("stuck") || msg.includes("help") || msg.includes("clue");
  const isComplexity = msg.includes("time") || msg.includes("space") || msg.includes("complexity") || msg.includes("big o") || msg.includes("o(n)");
  const isApproach = msg.includes("approach") || msg.includes("how") || msg.includes("solve") || msg.includes("idea") || msg.includes("think");
  const isEdgeCase = msg.includes("edge") || msg.includes("null") || msg.includes("empty") || msg.includes("corner");
  const isExplain = msg.includes("explain") || msg.includes("understand") || msg.includes("what does") || msg.includes("why");
  const isDataStructure = msg.includes("hashmap") || msg.includes("map") || msg.includes("stack") || msg.includes("queue") || msg.includes("pointer");
  const isCodeReview = msg.includes("my code") || msg.includes("look at") || msg.includes("review") || msg.includes("correct") || msg.includes("wrong");
  const isOptimize = msg.includes("optim") || msg.includes("better") || msg.includes("faster") || msg.includes("improve");

  if (analysis.isBlank && !isHint && !isApproach) {
    return `I notice you haven't written any code yet for "${question.title}". Let's start by thinking about the algorithm. What data structures come to mind when you read this problem?`;
  }

  if (isHint) {
    const hintIdx = Math.min(history.filter(h => h.sender === "ai" && h.text.includes("hint")).length, question.hints.length - 1);
    const hint = question.hints[hintIdx] || question.hints[0];
    return `Here's a hint to guide you: ${hint}\n\nTry to implement this idea in your code. If you're still stuck after trying, feel free to ask for another nudge!`;
  }

  if (isComplexity) {
    if (!analysis.isBlank) {
      return `Looking at your code, I can see you're using ${analysis.forCount > 1 ? "nested loops" : "a single loop"}${analysis.usesMap ? " with a HashMap" : ""}. This gives an estimated Time Complexity of **${analysis.timeComplexity}** and Space Complexity of **${analysis.spaceComplexity}**.\n\nThe optimal target for "${question.title}" is Time: ${question.optimalTimeComplexity}, Space: ${question.optimalSpaceComplexity}. ${analysis.timeComplexity === question.optimalTimeComplexity ? "Great — you're at the optimal time complexity!" : "Can you think of a way to bring it down to " + question.optimalTimeComplexity + "?"}`;
    }
    return `For "${question.title}", the optimal solution runs in ${question.optimalTimeComplexity} Time Complexity and ${question.optimalSpaceComplexity} Space Complexity. Think about what data structure would let you avoid a brute-force O(N²) nested loop approach.`;
  }

  if (isCodeReview && !analysis.isBlank) {
    const lines = analysis.lineCount;
    const ds = analysis.dataStructures.join(", ") || "basic variables";
    return `I've looked at your ${lines}-line solution in the editor. You're using ${ds}. The overall structure looks ${analysis.forCount > 0 ? "loop-based" : "recursive"}, giving approximately ${analysis.timeComplexity} time.\n\nOne thing to verify: have you handled edge cases like an empty input or a single-element list? Those are classic interview follow-up questions at companies like ${question.companies[0]} and ${question.companies[1]}.`;
  }

  if (isOptimize && !analysis.isBlank) {
    if (analysis.timeComplexity === question.optimalTimeComplexity) {
      return `Your current approach already achieves ${question.optimalTimeComplexity} time — that's the optimal! Now the question is about the constant factors and space. ${analysis.spaceComplexity === question.optimalSpaceComplexity ? "Your space complexity also looks optimal at " + question.optimalSpaceComplexity + "." : "Can you reduce memory usage to " + question.optimalSpaceComplexity + "?"}`;
    }
    return `Your current code is running at approximately ${analysis.timeComplexity}. To optimize to ${question.optimalTimeComplexity}, consider: ${question.hints[question.hints.length - 1]}. The key insight is usually to avoid re-computing values by storing results in a hash map or using two pointers.`;
  }

  if (isApproach) {
    return `For "${question.title}", there are a few approaches:\n\n1. **Brute Force**: ${question.difficulty === "Easy" ? "Usually O(N²) — possible but not ideal for interviews." : "Too slow for large inputs."}\n2. **Optimal**: Use ${question.optimalTimeComplexity === "O(N)" ? "a single pass with the right data structure" : "divide and conquer or two pointers"} to achieve ${question.optimalTimeComplexity} time.\n\nHint: ${question.hints[0]}\n\nStart by thinking about what information you need to track as you iterate through the input.`;
  }

  if (isEdgeCase) {
    return `Great that you're thinking about edge cases — this shows strong engineering thinking! For "${question.title}", key edge cases to consider:\n• Empty input (null head / empty array)\n• Single element input\n• All identical elements\n• Very large inputs (overflow potential?)\n\nMake sure your code handles these. Interviewers at ${question.companies[0]} specifically test these boundary conditions.`;
  }

  if (isDataStructure) {
    return `Good question about data structures! For "${question.title}", the key insight is: ${question.hints[Math.floor(question.hints.length / 2)]}. The choice of data structure directly determines your time and space complexity, so pick deliberately. Would you like me to explain why one structure works better than another here?`;
  }

  if (isExplain && !analysis.isBlank) {
    return `I see your code — let me help clarify. Your approach seems to ${analysis.forCount > 0 ? "iterate through the input" : "use recursion"} ${analysis.usesMap ? "while maintaining a hash map for lookups" : "tracking state with simple variables"}. ${question.hints[0]}\n\nDoes that align with what you were trying to implement? If something feels off, describe what you expected vs. what's happening.`;
  }

  // General conversational fallback — actually references their code state
  if (!analysis.isBlank) {
    return `Your code is taking shape — I can see ${analysis.lineCount} lines with ${analysis.forCount > 0 ? "loop-based logic" : "a recursive structure"}. You're about ${Math.round((analysis.lineCount / 10) * 100)}% of the way there structurally. What part are you currently working through? Feel free to explain your thinking — talking through your approach is itself evaluated in real placement interviews.`;
  }

  return `Let's think through "${question.title}" together. The key insight for this type of ${question.category} problem is to avoid an O(N²) brute-force approach. ${question.hints[0]}. Start writing your approach in the editor and I'll review it as you go!`;
}

// ── Smart Offline Evaluation Fallback ─────────────────────
function offlineEvaluate(question, code, language, chatHistory, timeSpentSeconds) {
  const analysis = analyseCode(code, language);
  const chatCount = chatHistory.filter(h => h.sender === "user").length;

  if (analysis.isBlank) {
    return {
      overallScore: 15,
      codeScore: 1, complexityScore: 1, communicationScore: chatCount > 1 ? 5 : 2,
      userTimeComplexity: "N/A", userSpaceComplexity: "N/A",
      optimalTimeComplexity: question.optimalTimeComplexity,
      optimalSpaceComplexity: question.optimalSpaceComplexity,
      complexityAnalysis: `No solution code was written in the editor for "${question.title}". The optimal benchmark is ${question.optimalTimeComplexity} time, ${question.optimalSpaceComplexity} space.`,
      strengths: ["Participated in the technical interview session"],
      improvements: [
        "Write your algorithm in the code editor before submitting",
        "Start with a brute-force approach, then optimize",
        "Use the 'Load Starter Code' button to get a template",
      ],
      detailedFeedback: `No executable solution code was detected in the editor for "${question.title}". To receive a meaningful evaluation, write your solution in the right-side Monaco editor, run it to verify it works, and then submit. Use the chat to discuss your approach with the AI interviewer!`,
      source: "offline-ai",
    };
  }

  const isOptimalTC = analysis.timeComplexity.replace(/\s/g, "") === question.optimalTimeComplexity.replace(/\s/g, "");
  const isOptimalSC = analysis.spaceComplexity.replace(/\s/g, "") === question.optimalSpaceComplexity.replace(/\s/g, "");

  let codeScore = 7.0;
  let complexityScore = isOptimalTC ? 9.0 : 6.0;
  let commScore = Math.min(10, 5 + chatCount * 0.8);

  // Reward good data structures
  if (analysis.usesMap || analysis.usesSet) codeScore += 0.5;
  // Penalise nested loops heavily when optimal is linear
  if (!isOptimalTC && (analysis.forCount >= 2 || (analysis.forCount >= 1 && analysis.whileCount >= 1))) {
    codeScore -= 1.5;
    complexityScore -= 1.0;
  }
  // Short code might mean incomplete
  if (analysis.lineCount < 5) { codeScore -= 2.0; complexityScore -= 2.0; }

  const overallScore = Math.min(100, Math.max(15,
    Math.round(codeScore * 4 + complexityScore * 3.5 + commScore * 2.5)
  ));

  const ds = analysis.dataStructures.length ? `using ${analysis.dataStructures.join(" and ")}` : "with basic variables";

  return {
    overallScore,
    codeScore: +codeScore.toFixed(1),
    complexityScore: +complexityScore.toFixed(1),
    communicationScore: +commScore.toFixed(1),
    userTimeComplexity: analysis.timeComplexity,
    userSpaceComplexity: analysis.spaceComplexity,
    optimalTimeComplexity: question.optimalTimeComplexity,
    optimalSpaceComplexity: question.optimalSpaceComplexity,
    complexityAnalysis: `Your ${analysis.lineCount}-line ${language} solution ${ds} runs at estimated ${analysis.timeComplexity} time complexity and ${analysis.spaceComplexity} space. The optimal target for "${question.title}" is ${question.optimalTimeComplexity} time and ${question.optimalSpaceComplexity} space. ${isOptimalTC ? "Your time complexity matches the optimal — excellent algorithmic thinking!" : `Your time complexity can be improved from ${analysis.timeComplexity} to ${question.optimalTimeComplexity} by eliminating the nested loop using a hash map or two-pointer technique.`}`,
    strengths: [
      isOptimalTC ? `Optimal ${question.optimalTimeComplexity} time complexity achieved` : `Functional algorithm submitted in ${language}`,
      analysis.dataStructures.length > 0 ? `Good use of ${analysis.dataStructures.join(", ")} data structure` : "Clean iterative structure",
      chatCount > 2 ? "Strong verbal communication — explained approach during interview" : "Solution code submitted on time",
    ],
    improvements: [
      isOptimalTC ? "Verify edge cases: empty input, single element, and null values" : `Optimise time complexity from ${analysis.timeComplexity} to ${question.optimalTimeComplexity} using a hash map`,
      isOptimalSC ? "Space complexity is optimal" : `Reduce space from ${analysis.spaceComplexity} to ${question.optimalSpaceComplexity} by processing in-place`,
      "Add inline comments explaining your loop invariants and variable purposes",
    ],
    detailedFeedback: `Candidate attempted "${question.title}" (${question.difficulty}) and submitted ${analysis.lineCount} lines of ${language} code in ${Math.floor(timeSpentSeconds / 60)}m ${timeSpentSeconds % 60}s. The solution demonstrates ${isOptimalTC ? "optimal algorithmic efficiency" : "basic problem-solving with room for complexity optimisation"}. ${chatCount > 2 ? "Active technical discussion during the session showed good communication." : "More verbal explanation of approach during the session would strengthen the evaluation."} This problem is commonly asked at ${question.companies.slice(0, 3).join(", ")}.`,
    source: "offline-ai",
  };
}

async function handleChat({ questionId, userMessage, code, language, history = [] }) {
  const question = getQuestionById(questionId);

  // Build real multi-turn conversation history for Gemini
  // Convert frontend chat history [{sender, text}] → Gemini [{role, text}] format
  const conversationTurns = history.map((msg) => ({
    role: msg.sender === "user" ? "user" : "model",
    text: msg.text,
  }));

  // If the last message is from the user (the current one), it's already in history;
  // otherwise add it now (defensive — depends on whether caller already appended it)
  const lastTurn = conversationTurns[conversationTurns.length - 1];
  if (!lastTurn || lastTurn.role !== "user") {
    conversationTurns.push({ role: "user", text: userMessage });
  }

  // Deep system instruction — gives Gemini full context
  const systemInstruction = `You are "CodeMentor AI", a senior placement technical interviewer and DSA mentor conducting a real coding interview.

INTERVIEW CONTEXT:
- Problem: "${question.title}" (${question.difficulty})
- Category: ${question.category}
- Source: ${question.source}
- Target Companies: ${question.companies.join(", ")}
- Problem Statement: ${question.description}
- Examples: ${JSON.stringify(question.examples)}
- Optimal Time Complexity: ${question.optimalTimeComplexity}
- Optimal Space Complexity: ${question.optimalSpaceComplexity}
- Available Hints: ${question.hints.join(" | ")}

CANDIDATE'S CURRENT CODE (${language}):
\`\`\`${language}
${code && code.trim().length > 5 ? code : "// No code written yet"}
\`\`\`

YOUR BEHAVIOUR RULES:
1. ALWAYS read the actual candidate code provided above and give specific feedback about THAT code, not generic advice.
2. Be conversational, warm, and encouraging like a real mentor — NOT robotic or formulaic.
3. If the candidate explains their approach, engage with the SPECIFIC approach they described.
4. If they ask about time/space complexity, analyse their ACTUAL code structure (nested loops = O(N²), single loop + hashmap = O(N) time O(N) space, etc).
5. If they ask for a hint, give a targeted hint based on WHERE they seem to be stuck.
6. If their code has a bug or logical issue, you may point it out subtly without giving the full solution.
7. NEVER give the same canned response twice. React to the conversation history.
8. Keep responses focused — 3-6 sentences max for chat, longer only if explaining a concept they asked about.
9. If no code is written yet, help them THINK through the problem, not just paste the answer.
10. Reference specific companies, LeetCode/GFG source where relevant for context.`;

  const geminiResponse = await callGeminiChat(systemInstruction, conversationTurns);
  if (geminiResponse) {
    return { reply: geminiResponse, source: "gemini" };
  }

  // Smart offline fallback — actually reads the code
  const reply = offlineChatResponse(question, userMessage, code, history);
  return { reply, source: "offline-ai" };
}

async function evaluateInterview({ questionId, code, language, chatHistory = [], timeSpentSeconds = 0 }) {
  const question = getQuestionById(questionId);
  const analysis = analyseCode(code, language);

  // Construct a single combined prompt for Gemini evaluation
  const evaluationPrompt = `You are a Senior Software Engineer and DSA Expert evaluating a placement interview submission.
Your evaluation must be based ENTIRELY on the actual code provided — do NOT give generic or templated responses.
Return ONLY a valid raw JSON object (no markdown, no backticks).

EVALUATE this placement interview submission:

PROBLEM: "${question.title}" (${question.difficulty}, ${question.category})
SOURCE: ${question.source}
TARGET COMPANIES: ${question.companies.join(", ")}
OPTIMAL TIME: ${question.optimalTimeComplexity}
OPTIMAL SPACE: ${question.optimalSpaceComplexity}

CANDIDATE CODE (${language}):
\`\`\`${language}
${code && code.trim().length > 5 ? code : "EMPTY — no code written"}
\`\`\`

CONVERSATION DURING INTERVIEW:
${chatHistory.map((c) => `${c.sender === "user" ? "Candidate" : "Interviewer"}: ${c.text}`).join("\n")}

TIME SPENT: ${Math.floor(timeSpentSeconds / 60)}m ${timeSpentSeconds % 60}s

ANALYSIS REQUIRED:
1. Read the actual code line by line. Identify loops, data structures, recursion patterns.
2. Determine the ACTUAL time and space complexity of the submitted code (not the optimal, the actual).
3. Identify if the code is correct, partially correct, or wrong for the given problem.
4. Note specific things the candidate did well or poorly in their CODE.
5. Evaluate communication quality based on the conversation transcript.

Return this EXACT JSON structure (no markdown, just raw JSON):
{
  "overallScore": <integer 0-100, based on actual code quality and correctness>,
  "codeScore": <float 0-10, based on correctness, readability, edge case handling>,
  "complexityScore": <float 0-10, based on how close candidate TC/SC is to optimal>,
  "communicationScore": <float 0-10, based on conversation quality and explanation>,
  "userTimeComplexity": "<actual TC of submitted code e.g. O(N), O(N^2), O(N log N)>",
  "userSpaceComplexity": "<actual SC of submitted code e.g. O(1), O(N)>",
  "optimalTimeComplexity": "${question.optimalTimeComplexity}",
  "optimalSpaceComplexity": "${question.optimalSpaceComplexity}",
  "complexityAnalysis": "<2-3 sentence specific analysis of why the code runs at the stated TC/SC, comparing to optimal>",
  "strengths": ["<specific strength 1 about the actual code>", "<specific strength 2>", "<specific strength 3>"],
  "improvements": ["<specific improvement 1 referencing actual code>", "<specific improvement 2>", "<specific improvement 3>"],
  "detailedFeedback": "<paragraph of 4-6 sentences giving holistic feedback referencing specific code patterns, algorithm choice, and interview performance>"
}`;

  const geminiResultRaw = await callGeminiEvaluation(evaluationPrompt);

  if (geminiResultRaw) {
    try {
      // Strip markdown code fences if Gemini wraps it anyway
      const cleanJson = geminiResultRaw
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/\s*```$/i, "")
        .trim();
      const parsed = JSON.parse(cleanJson);
      return { ...parsed, source: "gemini" };
    } catch (e) {
      console.warn("[AI] Gemini JSON parse failed:", e.message, "\nRaw:", geminiResultRaw.slice(0, 300));
    }
  }

  // Smart offline fallback
  return offlineEvaluate(question, code, language, chatHistory, timeSpentSeconds);
}

module.exports = {
  INTERVIEW_QUESTIONS,
  getRandomQuestion,
  getQuestionById,
  handleChat,
  evaluateInterview,
};
