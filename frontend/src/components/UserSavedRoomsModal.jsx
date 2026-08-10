import React, { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import "./UserSavedRoomsModal.css";

const SERVER_URL = process.env.REACT_APP_SERVER_URL || "http://localhost:5000";

export default function UserSavedRoomsModal({ isOpen, onClose, onSelectRoom }) {
  const { token } = useAuth();
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isOpen && token) {
      fetchMyRooms();
    }
  }, [isOpen, token]);

  const fetchMyRooms = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${SERVER_URL}/api/rooms/user/my-rooms`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setRooms(data.rooms || []);
      }
    } catch (err) {
      console.error("Failed to fetch saved rooms:", err);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="saved-rooms-overlay" onClick={onClose}>
      <div className="saved-rooms-card" onClick={(e) => e.stopPropagation()}>
        <button className="saved-rooms-close" onClick={onClose}>
          &times;
        </button>

        <h3 className="saved-rooms-title">📁 My Saved Rooms (MongoDB)</h3>
        <p className="saved-rooms-subtitle">Select a room to quickly open and resume your code</p>

        {loading ? (
          <div className="saved-rooms-loading">Loading saved rooms...</div>
        ) : rooms.length === 0 ? (
          <div className="saved-rooms-empty">
            No saved rooms yet. Create or edit a room to save it automatically to MongoDB!
          </div>
        ) : (
          <div className="saved-rooms-list">
            {rooms.map((room) => (
              <div
                key={room.roomId}
                className="saved-room-item"
                onClick={() => {
                  onSelectRoom(room.roomId);
                  onClose();
                }}
              >
                <div className="saved-room-info">
                  <span className="saved-room-name">{room.title || `Room ${room.roomId}`}</span>
                  <span className="saved-room-meta">
                    ID: <code>{room.roomId}</code> • {room.language.toUpperCase()}
                  </span>
                </div>
                <button className="saved-room-open-btn">Open →</button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
