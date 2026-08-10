// ============================================================
// UserList.jsx — Sidebar showing connected collaborators
// + AI Pair Programmer always shown at top
// + Instructor Mode role badges & Raised Hand queue
// ============================================================

import React from "react";
import { getUserColor } from "../utils/utils";
import "./UserList.css";

export default function UserList({
  users = [],
  currentSocketId,
  voiceStates = {},
  aiIsTyping = false,
  isInstructor = false,
  instructorMode = false,
  handRaises = [],
  onGrantPermission,
  onRevokePermission,
  onDismissHand,
}) {
  return (
    <div className="userlist">
      <div className="userlist__header">
        👥 Collaborators
        <span className="userlist__count">{users.length + 1}</span>
      </div>

      {/* ── Raised Hands Queue (Visible to Instructor) ── */}
      {isInstructor && instructorMode && handRaises.length > 0 && (
        <div className="userlist__hand-queue">
          <div className="userlist__hand-queue-title">
            🙋 Raised Hands ({handRaises.length})
          </div>
          <ul className="userlist__hand-queue-list">
            {handRaises.map((hr) => (
              <li key={hr.socketId} className="userlist__hand-item">
                <span className="userlist__hand-name">🙋 {hr.username}</span>
                <div className="userlist__hand-actions">
                  <button
                    className="userlist__hand-btn userlist__hand-btn--grant"
                    onClick={() => onGrantPermission?.(hr.socketId)}
                    title="Grant temporary edit permission"
                  >
                    Grant
                  </button>
                  <button
                    className="userlist__hand-btn userlist__hand-btn--dismiss"
                    onClick={() => onDismissHand?.(hr.socketId)}
                    title="Dismiss hand raise"
                  >
                    ✕
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <ul className="userlist__list">
        {/* ── AI Pair Programmer — always at top ──────────── */}
        <li className="userlist__item userlist__item--ai">
          <div className={`userlist__avatar userlist__avatar--ai ${aiIsTyping ? "userlist__avatar--ai-typing" : ""}`}>
            🤖
          </div>
          <div className="userlist__info">
            <span className="userlist__name">
              AI Pair Programmer
              {aiIsTyping && (
                <span className="userlist__ai-typing-badge">
                  <span className="userlist__ai-dot" />
                  <span className="userlist__ai-dot" />
                  <span className="userlist__ai-dot" />
                  typing
                </span>
              )}
            </span>
            <span className={`userlist__online-dot ${aiIsTyping ? "userlist__online-dot--ai-active" : ""}`} />
          </div>
        </li>

        {/* ── Real collaborators ─────────────────────────── */}
        {users.map((user) => {
          const isMe       = user.socketId === currentSocketId;
          const isUserInst = user.role === "instructor";
          const color      = isUserInst ? "#eab308" : getUserColor(user.socketId);
          const initials   = user.username.slice(0, 2).toUpperCase();

          const vState     = voiceStates[user.socketId] || {};
          const isJoined   = vState.isJoined;
          const isMuted    = vState.isMuted;
          const isSpeaking = vState.isSpeaking && !isMuted;

          return (
            <li
              key={user.socketId}
              className={`userlist__item ${isUserInst ? "userlist__item--instructor" : ""}`}
            >
              {/* Avatar with speaking ring */}
              <div
                className={`userlist__avatar ${isSpeaking ? "userlist__avatar--speaking" : ""} ${
                  isUserInst ? "userlist__avatar--instructor" : ""
                }`}
                style={{ background: color }}
                title={user.username}
              >
                {isUserInst ? "🎓" : initials}
              </div>

              <div className="userlist__info">
                <div className="userlist__name-row">
                  <span className="userlist__name">
                    {user.username}
                    {isMe && <span className="userlist__you"> (you)</span>}
                  </span>

                  {/* Voice status icon */}
                  {isJoined && (
                    <span className="userlist__voice-badge" title={isMuted ? "Muted" : "Voice Active"}>
                      {isMuted ? "🔇" : "🎙️"}
                    </span>
                  )}
                </div>

                {/* Role & Permission Badges */}
                <div className="userlist__badges-row">
                  {instructorMode && (
                    <span className={`userlist__role-badge ${isUserInst ? "instructor" : "student"}`}>
                      {isUserInst ? "👨‍🏫 Instructor" : "👨‍🎓 Student"}
                    </span>
                  )}

                  {user.hasPermission && !isUserInst && (
                    <span className="userlist__permission-badge">
                      ✍️ Permitted
                      {isInstructor && (
                        <button
                          className="userlist__revoke-btn"
                          onClick={() => onRevokePermission?.(user.socketId)}
                          title="Revoke edit permission"
                        >
                          ✕
                        </button>
                      )}
                    </span>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      {users.length === 0 && (
        <p className="userlist__empty">Waiting for others to join…</p>
      )}

      <div className="userlist__footer">
        Made with ❤️ by VR
      </div>
    </div>
  );
}
