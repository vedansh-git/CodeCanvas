// ============================================================
// ChatPanel.jsx — Real-time chat sidebar
// ============================================================

import React, { useState, useEffect, useRef } from "react";
import { formatTime } from "../utils/utils";
import "./ChatPanel.css";

export default function ChatPanel({
  messages,
  chatHistory,
  onSend,
  username,
  socketId,
  socketRef,
  roomId,
}) {
  const [input, setInput]           = useState("");
  const [isTyping, setIsTyping]     = useState(false);  // remote user typing
  const [typingUser, setTypingUser] = useState("");
  const bottomRef                   = useRef(null);

  // Fallback array guarantee
  const msgList = messages || chatHistory || [];

  // Auto-scroll to latest message
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgList]);

  function handleSend(e) {
    e.preventDefault();
    if (!input.trim()) return;
    const text = input.trim();
    if (onSend) {
      onSend(text);
    } else if (socketRef?.current && roomId) {
      socketRef.current.emit("chat-message", { roomId, message: text });
    }
    setInput("");
  }

  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      handleSend(e);
    }
  }

  return (
    <div className="chat">
      <div className="chat__header">
        <span>💬 Chat</span>
        <span className="chat__msg-count">{msgList.length} messages</span>
      </div>

      {/* Message list */}
      <div className="chat__messages">
        {msgList.length === 0 && (
          <p className="chat__empty">No messages yet. Say hi! 👋</p>
        )}

        {msgList.map((msg, idx) => {
          const isMine = msg.userId === socketId;
          const msgId  = msg.id || idx;
          return (
            <div
              key={msgId}
              className={`chat__msg ${isMine ? "chat__msg--mine" : ""}`}
            >
              {!isMine && (
                <span className="chat__msg-author">{msg.username}</span>
              )}
              <div className="chat__msg-bubble">{msg.message}</div>
              <span className="chat__msg-time">{formatTime(msg.timestamp)}</span>
            </div>
          );
        })}

        {/* Typing indicator placeholder */}
        {isTyping && (
          <div className="chat__typing">
            <span>{typingUser} is typing</span>
            <span className="chat__typing-dots">
              <span /><span /><span />
            </span>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <form className="chat__input-row" onSubmit={handleSend}>
        <input
          className="chat__input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type a message…"
          maxLength={500}
        />
        <button className="chat__send-btn" type="submit" disabled={!input.trim()}>
          ➤
        </button>
      </form>
    </div>
  );
}
