// ============================================================
// utils.js — Shared utility functions
// ============================================================

/**
 * Generate a random 6-character room ID (uppercase alphanumeric)
 */
export function generateRoomId() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

/**
 * Format an ISO timestamp to a human-readable time string
 */
export function formatTime(iso) {
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

/**
 * Generate a consistent color for a username (for cursor indicators)
 */
const COLORS = [
  "#6c63ff", "#00d97e", "#ff4d6a", "#ffd166",
  "#06d6f0", "#f4a261", "#e76f51", "#2a9d8f",
];

export function getUserColor(userId) {
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = userId.charCodeAt(i) + ((hash << 5) - hash);
  }
  return COLORS[Math.abs(hash) % COLORS.length];
}

/**
 * Supported languages config for Monaco + Judge0
 */
export const LANGUAGES = [
  { id: "javascript", label: "JavaScript", judge0Id: 63 },
  { id: "typescript", label: "TypeScript", judge0Id: 74 },
  { id: "python",     label: "Python",     judge0Id: 71 },
  { id: "java",       label: "Java",       judge0Id: 62 },
  { id: "cpp",        label: "C++",        judge0Id: 54 },
  { id: "c",          label: "C",          judge0Id: 50 },
  { id: "go",         label: "Go",         judge0Id: 60 },
  { id: "rust",       label: "Rust",       judge0Id: 73 },
];

export function getLanguageById(id) {
  return LANGUAGES.find((l) => l.id === id) || LANGUAGES[0];
}
