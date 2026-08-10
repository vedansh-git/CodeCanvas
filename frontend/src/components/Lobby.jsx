// ============================================================
// Lobby.jsx — Landing screen; create or join a room
// ============================================================

import React, { useState, useEffect } from "react";
import { generateRoomId } from "../utils/utils";
import CollabCodeLogo from "./CollabCodeLogo";
import AuthHeader from "./AuthHeader";
import { useAuth } from "../context/AuthContext";
import "./Lobby.css";

export default function Lobby({ onJoin }) {
  const { user } = useAuth();
  const [username, setUsername]   = useState(user?.name || "");
  const [roomId, setRoomId]       = useState("");
  const [mode, setMode]           = useState("create"); // "create" | "join"
  const [error, setError]         = useState("");

  useEffect(() => {
    if (user?.name && !username) {
      setUsername(user.name);
    }
  }, [user]);

  function handleSubmit(e) {
    e.preventDefault();
    setError("");

    const nameToUse = username.trim() || user?.name || "";
    if (!nameToUse) {
      return setError("Please enter a username.");
    }

    if (mode === "join" && !roomId.trim()) {
      return setError("Please enter a Room ID to join.");
    }

    const finalRoomId = mode === "create" ? generateRoomId() : roomId.trim().toUpperCase();
    onJoin(finalRoomId, nameToUse);
  }

  const handleSelectSavedRoom = (savedRoomId) => {
    const nameToUse = username.trim() || user?.name || "User";
    onJoin(savedRoomId, nameToUse);
  };

  return (
    <div className="lobby">
      {/* Background grid decoration */}
      <div className="lobby__grid" aria-hidden="true" />

      {/* Auth Header bar in upper corner */}
      <div style={{ position: "absolute", top: "1.5rem", right: "1.5rem", zIndex: 10 }}>
        <AuthHeader onSelectSavedRoom={handleSelectSavedRoom} />
      </div>

      <div className="lobby__card">
        {/* Logo */}
        <div className="lobby__logo">
          <CollabCodeLogo size={40} />
          <span className="lobby__logo-text">CodeCanvas</span>
        </div>

        <p className="lobby__tagline">
          Code together, in real-time — no setup required.
        </p>

        {/* Mode toggle */}
        <div className="lobby__tabs">
          <button
            className={`lobby__tab ${mode === "create" ? "active" : ""}`}
            onClick={() => { setMode("create"); setError(""); }}
          >
            Create Room
          </button>
          <button
            className={`lobby__tab ${mode === "join" ? "active" : ""}`}
            onClick={() => { setMode("join"); setError(""); }}
          >
            Join Room
          </button>
        </div>

        <form className="lobby__form" onSubmit={handleSubmit}>
          <div className="lobby__field">
            <label className="lobby__label">Your Name</label>
            <input
              className="lobby__input"
              type="text"
              placeholder="e.g. Alice"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              maxLength={24}
              autoFocus
            />
          </div>

          {mode === "join" && (
            <div className="lobby__field">
              <label className="lobby__label">Room ID</label>
              <input
                className="lobby__input mono"
                type="text"
                placeholder="e.g. AB12CD"
                value={roomId}
                onChange={(e) => setRoomId(e.target.value.toUpperCase())}
                maxLength={10}
              />
            </div>
          )}

          {error && <p className="lobby__error">{error}</p>}

          <button className="lobby__btn" type="submit">
            {mode === "create" ? "🚀 Create Room" : "🔗 Join Room"}
          </button>
        </form>

        {/* Feature highlights */}
        <div className="lobby__features">
          {["Real-time sync", "Live chat", "Run code", "Multi-language", "MongoDB Saved"].map((f) => (
            <span className="lobby__feature-tag" key={f}>{f}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
