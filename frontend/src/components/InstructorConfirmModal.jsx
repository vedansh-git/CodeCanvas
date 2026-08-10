// ============================================================
// InstructorConfirmModal.jsx — Confirmation Modal for Instructor Mode
// ============================================================

import React from "react";
import "./InstructorConfirmModal.css";

export default function InstructorConfirmModal({ isOpen, onConfirm, onCancel, isEnding = false }) {
  if (!isOpen) return null;

  return (
    <div className="instructor-modal__overlay">
      <div className="instructor-modal__card">
        <div className="instructor-modal__header">
          <div className="instructor-modal__icon">🎓</div>
          <h3>{isEnding ? "End Instructor Mode?" : "Start Instructor Mode?"}</h3>
        </div>

        <p className="instructor-modal__body">
          {isEnding ? (
            "This will end the live classroom session and restore standard editing permissions for all collaborators."
          ) : (
            "Students will enter read-only mode and automatically follow your actions in real time."
          )}
        </p>

        <div className="instructor-modal__actions">
          <button className="instructor-modal__btn instructor-modal__btn--cancel" onClick={onCancel}>
            Cancel
          </button>
          <button
            className={`instructor-modal__btn ${
              isEnding ? "instructor-modal__btn--danger" : "instructor-modal__btn--confirm"
            }`}
            onClick={onConfirm}
          >
            {isEnding ? "End Session" : "Start"}
          </button>
        </div>
      </div>
    </div>
  );
}
