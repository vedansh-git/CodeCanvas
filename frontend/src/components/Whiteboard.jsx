// ============================================================
// Whiteboard.jsx — Collaborative drawing canvas
// Uses HTML Canvas + Socket.IO to sync drawing in real time
// ============================================================

import React, { useRef, useEffect, useState, useCallback } from "react";
import "./Whiteboard.css";

// Available pen colors
const COLORS = [
  { label: "White",  value: "#ffffff" },
  { label: "Red",    value: "#ff4d6a" },
  { label: "Green",  value: "#00d97e" },
  { label: "Blue",   value: "#4d9eff" },
  { label: "Yellow", value: "#ffd166" },
  { label: "Purple", value: "#b490ff" },
  { label: "Orange", value: "#ff9a3c" },
  { label: "Cyan",   value: "#06d6f0" },
];

const LINE_WIDTHS = [2, 4, 8, 14];

export default function Whiteboard({ socketRef, roomId }) {
  const canvasRef   = useRef(null);
  const isDrawing   = useRef(false);
  const lastPos     = useRef({ x: 0, y: 0 });

  const [color, setColor]           = useState("#ffffff");
  const [lineWidth, setLineWidth]   = useState(4);
  const [isEraser, setIsEraser]     = useState(false);

  // ── Helper: get canvas-relative mouse position ────────────
  function getPos(e, canvas) {
    const rect = canvas.getBoundingClientRect();
    // Support both mouse and touch events
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: (clientX - rect.left) * (canvas.width  / rect.width),
      y: (clientY - rect.top)  * (canvas.height / rect.height),
    };
  }

  // ── Draw a line segment on the canvas ─────────────────────
  const drawLine = useCallback((ctx, x0, y0, x1, y1, penColor, penWidth) => {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.strokeStyle = penColor;
    ctx.lineWidth   = penWidth;
    ctx.lineCap     = "round";
    ctx.lineJoin    = "round";
    ctx.stroke();
    ctx.closePath();
  }, []);

  // ── Listen for remote drawing events ──────────────────────
  useEffect(() => {
    const socket = socketRef.current;
    if (!socket) return;

    // Handle incoming draw data from other users
    const handleRemoteDraw = ({ drawData }) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      drawLine(ctx, drawData.x0, drawData.y0, drawData.x1, drawData.y1, drawData.color, drawData.lineWidth);
    };

    // Handle clear canvas from any user
    const handleRemoteClear = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      // Fill with dark background
      ctx.fillStyle = "#0f0f1a";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    };

    socket.on("whiteboard-draw",  handleRemoteDraw);
    socket.on("whiteboard-clear", handleRemoteClear);

    return () => {
      socket.off("whiteboard-draw",  handleRemoteDraw);
      socket.off("whiteboard-clear", handleRemoteClear);
    };
  }, [drawLine, socketRef]);

  // ── Initialize canvas background ──────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#0f0f1a";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }, []);

  // ── Mouse / Touch event handlers ──────────────────────────
  const handleMouseDown = (e) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    isDrawing.current = true;
    lastPos.current = getPos(e, canvas);
  };

  const handleMouseMove = (e) => {
    e.preventDefault();
    if (!isDrawing.current) return;

    const canvas = canvasRef.current;
    const ctx    = canvas.getContext("2d");
    const pos    = getPos(e, canvas);

    const penColor = isEraser ? "#0f0f1a" : color;
    const penWidth = isEraser ? 24 : lineWidth;

    // Draw locally
    drawLine(ctx, lastPos.current.x, lastPos.current.y, pos.x, pos.y, penColor, penWidth);

    // Send to other users via socket
    socketRef.current?.emit("whiteboard-draw", {
      roomId,
      drawData: {
        x0: lastPos.current.x,
        y0: lastPos.current.y,
        x1: pos.x,
        y1: pos.y,
        color: penColor,
        lineWidth: penWidth,
      },
    });

    lastPos.current = pos;
  };

  const handleMouseUp = (e) => {
    e.preventDefault();
    isDrawing.current = false;
  };

  // ── Clear canvas (broadcast to everyone) ──────────────────
  const handleClear = () => {
    socketRef.current?.emit("whiteboard-clear", { roomId });
    // Local clear is handled by the "whiteboard-clear" event listener above
  };

  return (
    <div className="whiteboard">
      {/* Toolbar */}
      <div className="whiteboard__toolbar">
        <div className="whiteboard__toolbar-left">
          {/* Color swatches */}
          <div className="whiteboard__colors">
            {COLORS.map((c) => (
              <button
                key={c.value}
                className={`whiteboard__color-swatch ${color === c.value && !isEraser ? "active" : ""}`}
                style={{ background: c.value }}
                onClick={() => { setColor(c.value); setIsEraser(false); }}
                title={c.label}
              />
            ))}
          </div>

          {/* Line width selector */}
          <div className="whiteboard__widths">
            {LINE_WIDTHS.map((w) => (
              <button
                key={w}
                className={`whiteboard__width-btn ${lineWidth === w && !isEraser ? "active" : ""}`}
                onClick={() => { setLineWidth(w); setIsEraser(false); }}
                title={`${w}px`}
              >
                <span style={{ width: w, height: w, borderRadius: "50%", background: "currentColor", display: "block" }} />
              </button>
            ))}
          </div>

          {/* Eraser */}
          <button
            className={`whiteboard__eraser-btn ${isEraser ? "active" : ""}`}
            onClick={() => setIsEraser((v) => !v)}
            title="Eraser"
          >
            ⌫ Eraser
          </button>
        </div>

        {/* Clear all */}
        <button className="whiteboard__clear-btn" onClick={handleClear}>
          🗑 Clear All
        </button>
      </div>

      {/* Canvas */}
      <div className="whiteboard__canvas-wrap">
        <canvas
          ref={canvasRef}
          width={1200}
          height={700}
          className="whiteboard__canvas"
          style={{ cursor: isEraser ? "cell" : "crosshair" }}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onTouchStart={handleMouseDown}
          onTouchMove={handleMouseMove}
          onTouchEnd={handleMouseUp}
        />
      </div>
    </div>
  );
}
