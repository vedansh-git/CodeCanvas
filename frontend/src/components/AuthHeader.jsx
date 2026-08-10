import React, { useState } from "react";
import { useAuth } from "../context/AuthContext";
import AuthModal from "./AuthModal";
import UserSavedRoomsModal from "./UserSavedRoomsModal";
import "./AuthHeader.css";

export default function AuthHeader({ onSelectSavedRoom }) {
  const { user, isAuthenticated, logout } = useAuth();
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showSavedRoomsModal, setShowSavedRoomsModal] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);

  return (
    <div className="auth-header-container">
      {isAuthenticated && user ? (
        <div className="auth-user-section">
          {onSelectSavedRoom && (
            <button
              className="auth-saved-rooms-btn"
              onClick={() => setShowSavedRoomsModal(true)}
            >
              📁 Saved Rooms
            </button>
          )}

          <div className="auth-profile-badge" onClick={() => setShowDropdown(!showDropdown)}>
            <img
              src={user.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${user.name}`}
              alt={user.name}
              className="auth-avatar"
            />
            <span className="auth-username">{user.name}</span>
            <span className="auth-arrow">▾</span>
          </div>

          {showDropdown && (
            <div className="auth-dropdown-menu" onClick={(e) => e.stopPropagation()}>
              <div className="auth-dropdown-user-info">
                <strong>{user.name}</strong>
                <span>{user.email}</span>
              </div>
              <hr className="auth-dropdown-divider" />
              {onSelectSavedRoom && (
                <button
                  className="auth-dropdown-item"
                  onClick={() => {
                    setShowSavedRoomsModal(true);
                    setShowDropdown(false);
                  }}
                >
                  📁 My Saved Rooms
                </button>
              )}
              <button
                className="auth-dropdown-item danger"
                onClick={() => {
                  logout();
                  setShowDropdown(false);
                }}
              >
                🚪 Log Out
              </button>
            </div>
          )}
        </div>
      ) : (
        <button className="auth-login-trigger-btn" onClick={() => setShowAuthModal(true)}>
          👤 Log In / Sign Up
        </button>
      )}

      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
      />

      {onSelectSavedRoom && (
        <UserSavedRoomsModal
          isOpen={showSavedRoomsModal}
          onClose={() => setShowSavedRoomsModal(false)}
          onSelectRoom={onSelectSavedRoom}
        />
      )}
    </div>
  );
}
