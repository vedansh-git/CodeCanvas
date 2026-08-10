// ============================================================
// CodeEditor.jsx — Monaco Editor wrapper with cursor sync
// + AI Pair Programmer cursor decoration
// + Instructor Mode: Gold cursor, Spotlight selection, Laser Pointer, Scroll Sync, Read-Only mode
// ============================================================

import React, { useRef, useCallback, useEffect, useState, useMemo } from "react";
import Editor from "@monaco-editor/react";
import "./CodeEditor.css";

// Map our language IDs to Monaco's language identifiers
const MONACO_LANG_MAP = {
  javascript: "javascript",
  typescript: "typescript",
  python:     "python",
  java:       "java",
  cpp:        "cpp",
  c:          "c",
  go:         "go",
  rust:       "rust",
};

// Distinct curated colors for remote users
const USER_COLORS = [
  "#388bfd", // blue
  "#3fb950", // green
  "#a371f7", // purple
  "#f0883e", // orange
  "#f85149", // red
  "#238636", // dark green
  "#db6d28", // deep orange
  "#d2a8ff", // lavender
];

// Fixed identities
const AI_PAIR_USER_ID    = "ai-pair";
const AI_PAIR_COLOR      = "#a855f7"; // vibrant purple
const AI_PAIR_NAME       = "🤖 AI";
const INSTRUCTOR_COLOR   = "#eab308"; // gold

function getColor(username, role) {
  if (role === "instructor") return INSTRUCTOR_COLOR;
  if (!username) return USER_COLORS[0];
  let hash = 0;
  for (let i = 0; i < username.length; i++) {
    hash = username.charCodeAt(i) + ((hash << 5) - hash);
  }
  return USER_COLORS[Math.abs(hash) % USER_COLORS.length];
}

export default function CodeEditor({
  code,
  language,
  onChange,
  socketRef,
  roomId,
  username,
  users = [],
  onEditorMount,
  readOnly = false,
  isInstructor = false,
  isStudent = false,
  laserPosition = null,
  spotlightSelection = null,
  isPresentationMode = false,
  onScrollChange,
  onSpotlightSelect,
}) {
  const editorRef = useRef(null);
  const monacoRef = useRef(null);

  // Track active user styling info: Map<socketId, { username, color }>
  const [userStylesMap, setUserStylesMap] = useState(
    () => new Map([[AI_PAIR_USER_ID, { username: AI_PAIR_NAME, color: AI_PAIR_COLOR }]])
  );

  // Track Monaco decoration IDs per user: { [socketId]: string[] }
  const remoteDecorations = useRef({});
  const spotlightDecorations = useRef([]);

  // ── Sync userStylesMap whenever `users` prop changes ──────
  useEffect(() => {
    setUserStylesMap((prev) => {
      const next = new Map(prev);
      if (!next.has(AI_PAIR_USER_ID)) {
        next.set(AI_PAIR_USER_ID, { username: AI_PAIR_NAME, color: AI_PAIR_COLOR });
      }
      let changed = false;
      users.forEach((u) => {
        const uColor = u.role === "instructor" ? INSTRUCTOR_COLOR : getColor(u.username, u.role);
        const uLabel = u.role === "instructor" ? `👨‍🏫 ${u.username}` : u.username;
        if (!next.has(u.socketId) || next.get(u.socketId).color !== uColor) {
          next.set(u.socketId, { username: uLabel, color: uColor });
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [users]);

  // ── Inject Dynamic CSS for Remote Cursors & Badges ────────
  const dynamicStyles = useMemo(() => {
    const rules = [];
    userStylesMap.forEach(({ username: uName, color }, socketId) => {
      const safeName = (uName || "User").replace(/["\\]/g, "");
      let rgba = "rgba(56, 139, 253, 0.25)";
      if (color.startsWith("#")) {
        const hex     = color.slice(1);
        const fullHex = hex.length === 3 ? hex.split("").map((c) => c + c).join("") : hex;
        const num     = parseInt(fullHex, 16);
        if (!isNaN(num)) {
          const r = (num >> 16) & 255;
          const g = (num >> 8) & 255;
          const b = num & 255;
          rgba = `rgba(${r}, ${g}, ${b}, 0.25)`;
        }
      }
      rules.push(`
        .user-cursor-${socketId} {
          border-left-color: ${color} !important;
        }
        .user-cursor-${socketId}::after {
          content: "${safeName}" !important;
          background-color: ${color} !important;
        }
        .user-selection-${socketId} {
          background-color: ${rgba} !important;
        }
      `);
    });
    return rules.join("\n");
  }, [userStylesMap]);

  // ── Clean up decorations for disconnected users ──────────
  useEffect(() => {
    if (!editorRef.current) return;
    const editor = editorRef.current;
    const activeSocketIds = new Set(users.map((u) => u.socketId));
    activeSocketIds.add(AI_PAIR_USER_ID);

    for (const [userId, decIds] of Object.entries(remoteDecorations.current)) {
      if (!activeSocketIds.has(userId)) {
        editor.deltaDecorations(decIds, []);
        delete remoteDecorations.current[userId];
      }
    }
  }, [users]);

  // ── Helper: apply a cursor/selection decoration for a user ─
  const applyRemoteDecoration = useCallback((editor, monaco, userId, uName, color, sel) => {
    setUserStylesMap((prev) => {
      if (!prev.has(userId)) {
        const next = new Map(prev);
        next.set(userId, { username: uName, color });
        return next;
      }
      return prev;
    });

    const newDecorations = [];

    newDecorations.push({
      range: new monaco.Range(
        sel.positionLineNumber || sel.startLineNumber,
        sel.positionColumn     || sel.startColumn,
        sel.positionLineNumber || sel.startLineNumber,
        sel.positionColumn     || sel.startColumn,
      ),
      options: {
        className: `remote-cursor-caret user-cursor-${userId}`,
        stickiness: monaco.editor.TrackedRangeStickiness.GrowsOnlyWhenTypingBefore,
      },
    });

    const hasSelection =
      (sel.startLineNumber !== sel.endLineNumber) ||
      (sel.startColumn    !== sel.endColumn);
    if (hasSelection) {
      newDecorations.push({
        range: new monaco.Range(
          sel.startLineNumber,
          sel.startColumn,
          sel.endLineNumber,
          sel.endColumn,
        ),
        options: {
          className: `remote-cursor-selection user-selection-${userId}`,
          stickiness: monaco.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges,
        },
      });
    }

    const oldDecs = remoteDecorations.current[userId] || [];
    remoteDecorations.current[userId] = editor.deltaDecorations(oldDecs, newDecorations);
  }, []);

  // ── Apply Spotlight Selection (Yellow Code Highlight) ──────
  useEffect(() => {
    if (!editorRef.current || !monacoRef.current) return;
    const editor = editorRef.current;
    const monaco = monacoRef.current;

    if (!spotlightSelection || !isStudent) {
      spotlightDecorations.current = editor.deltaDecorations(spotlightDecorations.current, []);
      return;
    }

    const newSpotlightDecs = [{
      range: new monaco.Range(
        spotlightSelection.startLineNumber,
        spotlightSelection.startColumn,
        spotlightSelection.endLineNumber,
        spotlightSelection.endColumn
      ),
      options: {
        className: "instructor-spotlight-highlight",
        isWholeLine: false,
        stickiness: monaco.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges,
      },
    }];

    spotlightDecorations.current = editor.deltaDecorations(spotlightDecorations.current, newSpotlightDecs);
  }, [spotlightSelection, isStudent]);

  // ── Editor mounted callback ────────────────────────────
  const handleEditorDidMount = useCallback((editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;

    onEditorMount?.(editor, monaco);

    // Sync scroll events from instructor
    editor.onDidScrollChange((e) => {
      if (isInstructor) {
        onScrollChange?.({ top: e.scrollTop, left: e.scrollLeft });
      }
    });

    // Listen to cursor/selection changes
    editor.onDidChangeCursorSelection((e) => {
      if (readOnly) return; // ignore selection broadcasting if read-only

      socketRef.current?.emit("cursor-move", {
        roomId,
        selection: {
          startLineNumber:    e.selection.startLineNumber,
          startColumn:        e.selection.startColumn,
          endLineNumber:      e.selection.endLineNumber,
          endColumn:          e.selection.endColumn,
          positionLineNumber: e.selection.positionLineNumber,
          positionColumn:     e.selection.positionColumn,
        },
      });

      if (isInstructor) {
        const hasSelection =
          (e.selection.startLineNumber !== e.selection.endLineNumber) ||
          (e.selection.startColumn !== e.selection.endColumn);
        onSpotlightSelect?.(hasSelection ? {
          startLineNumber: e.selection.startLineNumber,
          startColumn:     e.selection.startColumn,
          endLineNumber:   e.selection.endLineNumber,
          endColumn:       e.selection.endColumn,
        } : null);
      }
    });

    // Socket listeners for remote cursor/selection
    socketRef.current?.on("cursor-update", ({ userId, username: remoteUser, cursor, selection }) => {
      if (!editorRef.current) return;
      if (!userId || userId === socketRef.current?.id) return;

      const sel = selection || {
        startLineNumber:    cursor?.lineNumber || 1,
        startColumn:        cursor?.column     || 1,
        endLineNumber:      cursor?.lineNumber || 1,
        endColumn:          cursor?.column     || 1,
        positionLineNumber: cursor?.lineNumber || 1,
        positionColumn:     cursor?.column     || 1,
      };

      const userObj = users.find((u) => u.socketId === userId);
      const color = userObj?.role === "instructor" ? INSTRUCTOR_COLOR : getColor(remoteUser);
      const label = userObj?.role === "instructor" ? `👨‍🏫 ${remoteUser}` : remoteUser;

      applyRemoteDecoration(editor, monaco, userId, label || "User", color, sel);
    });

    socketRef.current?.on("ai-cursor-update", ({ selection }) => {
      if (!editorRef.current || !selection) return;
      applyRemoteDecoration(editor, monaco, AI_PAIR_USER_ID, AI_PAIR_NAME, AI_PAIR_COLOR, selection);
    });

    socketRef.current?.on("ai-cursor-clear", () => {
      if (!editorRef.current) return;
      const oldDecs = remoteDecorations.current[AI_PAIR_USER_ID] || [];
      remoteDecorations.current[AI_PAIR_USER_ID] = editor.deltaDecorations(oldDecs, []);
    });

  }, [roomId, socketRef, applyRemoteDecoration, onEditorMount, isInstructor, readOnly, onScrollChange, onSpotlightSelect, users]);

  return (
    <div className="code-editor">
      <style>{dynamicStyles}</style>

      {/* Laser Pointer overlay */}
      {laserPosition && laserPosition.active && (
        <div
          className="instructor-laser-pointer"
          style={{
            left: `${laserPosition.x}px`,
            top: `${laserPosition.y}px`,
          }}
        >
          <div className="instructor-laser-pointer__spot" />
          <div className="instructor-laser-pointer__label">👨‍🏫 Instructor</div>
        </div>
      )}

      <Editor
        height="100%"
        language={MONACO_LANG_MAP[language] || "javascript"}
        value={code}
        onChange={readOnly ? undefined : onChange}
        onMount={handleEditorDidMount}
        theme="vs-dark"
        options={{
          readOnly:             readOnly,
          fontSize:             isPresentationMode ? 16 : 14,
          fontFamily:           "'JetBrains Mono', 'Cascadia Code', monospace",
          fontLigatures:        true,
          minimap:              { enabled: !isPresentationMode, scale: 0.75 },
          scrollBeyondLastLine: false,
          wordWrap:             "on",
          tabSize:              2,
          lineNumbers:          "on",
          renderLineHighlight:  "all",
          cursorBlinking:       "smooth",
          smoothScrolling:      true,
          padding:              { top: 16, bottom: 16 },
          bracketPairColorization: { enabled: true },
          suggest:              { showKeywords: !readOnly },
          quickSuggestions:     !readOnly,
          renderWhitespace:     "selection",
          domReadOnly:          readOnly,
        }}
        loading={
          <div className="code-editor__loading">
            <span className="code-editor__spinner" />
            Loading editor…
          </div>
        }
      />
    </div>
  );
}
