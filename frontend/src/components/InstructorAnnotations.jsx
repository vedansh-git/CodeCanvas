// ============================================================
// InstructorAnnotations.jsx — Live Drawing/Highlighting Overlay
// ============================================================

import React, { useRef, useState, useEffect } from "react";
import "./InstructorAnnotations.css";

export default function InstructorAnnotations({
  isInstructor,
  annotations = [],
  onAddAnnotation,
  onClearAnnotations,
  enabled = false,
}) {
  const [isDrawing, setIsDrawing] = useState(false);
  const [currentPath, setCurrentPath] = useState([]);
  const [tool, setTool] = useState("freehand"); // "freehand", "circle", "highlight"
  const svgRef = useRef(null);

  const getPointerPos = (e) => {
    if (!svgRef.current) return { x: 0, y: 0 };
    const rect = svgRef.current.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handleMouseDown = (e) => {
    if (!isInstructor || !enabled) return;
    setIsDrawing(true);
    const pos = getPointerPos(e);
    setCurrentPath([pos]);
  };

  const handleMouseMove = (e) => {
    if (!isDrawing || !enabled) return;
    const pos = getPointerPos(e);
    setCurrentPath((prev) => [...prev, pos]);
  };

  const handleMouseUp = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    if (currentPath.length > 1) {
      onAddAnnotation?.({
        id: Date.now(),
        tool,
        points: currentPath,
        color: tool === "highlight" ? "rgba(250, 204, 21, 0.4)" : "#ef4444",
      });
    }
    setCurrentPath([]);
  };

  return (
    <div className={`instructor-annotations ${enabled ? "active" : ""}`}>
      {/* Annotation Options Toolbar (Positions cleanly below main floating dock) */}
      {isInstructor && enabled && (
        <div className="instructor-annotations__toolbar">
          <span className="instructor-annotations__title">✏️ Annotation Tools:</span>
          <button
            className={`instructor-annotations__btn ${tool === "freehand" ? "active" : ""}`}
            onClick={() => setTool("freehand")}
            title="Draw Freehand Line"
          >
            ✏️ Draw
          </button>
          <button
            className={`instructor-annotations__btn ${tool === "highlight" ? "active" : ""}`}
            onClick={() => setTool("highlight")}
            title="Highlight Code"
          >
            🖍️ Highlight
          </button>
          <button
            className="instructor-annotations__btn instructor-annotations__btn--clear"
            onClick={onClearAnnotations}
            title="Clear All Drawings"
          >
            🗑️ Clear All
          </button>
        </div>
      )}

      {/* SVG Canvas Layer */}
      <svg
        ref={svgRef}
        className="instructor-annotations__svg"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
      >
        {/* Render saved annotations */}
        {annotations.map((ann) => {
          if (!ann.points || ann.points.length < 2) return null;
          const pointsStr = ann.points.map((p) => `${p.x},${p.y}`).join(" ");
          return (
            <polyline
              key={ann.id}
              points={pointsStr}
              fill="none"
              stroke={ann.color || "#ef4444"}
              strokeWidth={ann.tool === "highlight" ? 18 : 3}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          );
        })}

        {/* Render active in-progress drawing */}
        {currentPath.length > 1 && (
          <polyline
            points={currentPath.map((p) => `${p.x},${p.y}`).join(" ")}
            fill="none"
            stroke={tool === "highlight" ? "rgba(250, 204, 21, 0.4)" : "#ef4444"}
            strokeWidth={tool === "highlight" ? 18 : 3}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </svg>
    </div>
  );
}
