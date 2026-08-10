// ============================================================
// VoiceControl.jsx — Discord-style Voice Control Bar Widget
// ============================================================

import React from "react";
import "./VoiceControl.css";

export default function VoiceControl({
  isConnected,
  isMuted,
  isDeafened,
  onJoin,
  onLeave,
  onToggleMute,
  onToggleDeafen,
  activeVoiceCount = 0,
}) {
  if (!isConnected) {
    return (
      <div className="voice-control">
        <button
          className="voice-control__btn voice-control__btn--join"
          onClick={onJoin}
          title="Join Live Voice Coding (Open Mic)"
        >
          🎙️ Join Voice
        </button>
      </div>
    );
  }

  return (
    <div className="voice-control">
      <div className="voice-control__status" title="Connected to Voice Channel">
        <span className="voice-control__dot" />
        <span>Voice ({activeVoiceCount})</span>
      </div>

      {/* Mic Mute Toggle */}
      <button
        className={`voice-control__btn ${isMuted ? "voice-control__btn--muted" : "voice-control__btn--active"}`}
        onClick={onToggleMute}
        title={isMuted ? "Unmute Microphone" : "Mute Microphone"}
      >
        {isMuted ? "🔇" : "🎙️"}
      </button>

      {/* Deafen Audio Toggle */}
      <button
        className={`voice-control__btn ${isDeafened ? "voice-control__btn--deafened" : ""}`}
        onClick={onToggleDeafen}
        title={isDeafened ? "Undeafen Audio" : "Deafen Audio"}
      >
        {isDeafened ? "🎧" : "🔊"}
      </button>

      {/* Leave Voice Channel */}
      <button
        className="voice-control__btn voice-control__btn--leave"
        onClick={onLeave}
        title="Leave Voice Channel"
      >
        ✕ Leave
      </button>
    </div>
  );
}
