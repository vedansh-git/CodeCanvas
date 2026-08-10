// ============================================================
// useSocket.js — Custom hook that manages the Socket.IO
// connection and exposes typed event helpers
// ============================================================

import { useEffect, useRef, useCallback } from "react";
import { io } from "socket.io-client";

const SERVER_URL = process.env.REACT_APP_SERVER_URL || "http://localhost:5000";

export function useSocket() {
  // Persist the socket across re-renders without causing them
  const socketRef = useRef(null);

  useEffect(() => {
    // Create connection once on mount
    socketRef.current = io(SERVER_URL, {
      transports: ["websocket"],
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    // Cleanup on unmount
    return () => {
      socketRef.current?.disconnect();
    };
  }, []);

  // ── Emit helpers ────────────────────────────────────────────
  const emit = useCallback((event, data) => {
    socketRef.current?.emit(event, data);
  }, []);

  // ── Subscribe to an event, auto-cleanup on re-render ────────
  const on = useCallback((event, handler) => {
    socketRef.current?.on(event, handler);
    return () => socketRef.current?.off(event, handler);
  }, []);

  const off = useCallback((event, handler) => {
    socketRef.current?.off(event, handler);
  }, []);

  return { socket: socketRef.current, emit, on, off, socketRef };
}
