// ============================================================
// roomManager.js — In-memory room state with MongoDB persistence
// Extended with Instructor Mode state & role tracking
// ============================================================

const mongoose = require("mongoose");
const Room = require("./models/Room");
const Message = require("./models/Message");

const DEFAULT_CODE = `// Welcome to CollabCode! 🚀
// Start typing to collaborate in real-time.

function greet(name) {
  return \`Hello, \${name}! Let's build something together.\`;
}

console.log(greet("World"));
`;

const rooms = new Map();
const userRoomMap = new Map();
const dbSaveTimeouts = new Map(); // Debounce timers for code persistence

const roomManager = {
  _getOrCreate(roomId) {
    if (!rooms.has(roomId)) {
      rooms.set(roomId, {
        code: DEFAULT_CODE,
        language: "javascript",
        ownerId: null,
        title: `Room ${roomId}`,
        users: new Map(),
        chatHistory: [],
        selectedProblemId: null,
        // ── Instructor Mode State ──
        instructorId: null,           // Socket ID of instructor
        instructorMode: false,        // Is instructor mode active
        sessionStartTime: null,       // Session start timestamp
        handRaises: new Map(),        // Map<socketId, { socketId, username, timestamp }>
        grantedStudents: new Set(),   // Set<socketId> of students with edit permissions
        annotations: [],              // Array of drawing/highlight annotations
        instructorState: {            // Synchronized instructor UI state
          activeTab: "editor",
          scroll: { top: 0, left: 0 },
          spotlightSelection: null,
          laser: { x: 0, y: 0, active: false },
          isPresentationMode: false,
        },
      });

      // Async fetch from MongoDB if DB is connected
      this._loadFromDB(roomId);
    }
    return rooms.get(roomId);
  },

  async _loadFromDB(roomId) {
    try {
      const roomDoc = await Room.findOne({ roomId });
      const room = rooms.get(roomId);
      if (roomDoc && room) {
        if (roomDoc.code) room.code = roomDoc.code;
        if (roomDoc.language) room.language = roomDoc.language;
        if (roomDoc.owner) room.ownerId = roomDoc.owner;
        if (roomDoc.title) room.title = roomDoc.title;
      }

      const dbMessages = await Message.find({ roomId }).sort({ createdAt: 1 }).limit(100);
      if (dbMessages && dbMessages.length > 0 && room) {
        room.chatHistory = dbMessages.map((m) => ({
          id: m._id.toString(),
          sender: m.sender,
          username: m.sender,
          text: m.text,
          message: m.text,
          timestamp: m.timestamp,
        }));
      }
    } catch (err) {
      console.error("Error loading room from DB:", err.message);
    }
  },

  addUser(roomId, socketId, username, userId = null) {
    const room = this._getOrCreate(roomId);
    room.users.set(socketId, { socketId, username, userId });
    userRoomMap.set(socketId, roomId);

    if (userId && !room.ownerId) {
      room.ownerId = userId;
    }

    // Immediately persist/sync room to DB upon user joining
    this._saveToDBImmediately(roomId, userId);
  },

  removeUser(roomId, socketId) {
    const room = rooms.get(roomId);
    if (!room) return;
    
    // If instructor leaves, clear instructor mode
    if (room.instructorId === socketId) {
      room.instructorId = null;
      room.instructorMode = false;
      room.handRaises.clear();
      room.grantedStudents.clear();
    }
    
    room.handRaises.delete(socketId);
    room.grantedStudents.delete(socketId);

    room.users.delete(socketId);
    userRoomMap.delete(socketId);

    if (room.users.size === 0) {
      // Save code state to DB before clearing from memory
      this._saveToDBImmediately(roomId);
      rooms.delete(roomId);
    }
  },

  getUsers(roomId) {
    const room = rooms.get(roomId);
    if (!room) return [];
    
    return Array.from(room.users.values()).map((user) => ({
      ...user,
      role: room.instructorMode
        ? user.socketId === room.instructorId
          ? "instructor"
          : "student"
        : "collaborator",
      hasPermission: room.grantedStudents.has(user.socketId),
      hasRaisedHand: room.handRaises.has(user.socketId),
    }));
  },

  getUser(roomId, socketId) {
    return rooms.get(roomId)?.users.get(socketId) || null;
  },

  getUserRoom(socketId) {
    return userRoomMap.get(socketId) || null;
  },

  getRoomState(roomId) {
    const room = this._getOrCreate(roomId);
    return {
      code: room.code,
      language: room.language,
      users: this.getUsers(roomId),
      chatHistory: room.chatHistory,
      selectedProblemId: room.selectedProblemId,
      instructorMode: room.instructorMode,
      instructorId: room.instructorId,
      sessionStartTime: room.sessionStartTime,
      handRaises: Array.from(room.handRaises.values()),
      grantedStudents: Array.from(room.grantedStudents),
      annotations: room.annotations,
      instructorState: room.instructorState,
    };
  },

  getRoomCount() {
    return rooms.size;
  },

  updateCode(roomId, code) {
    const room = rooms.get(roomId);
    if (room) {
      room.code = code;
      this._debounceSaveToDB(roomId);
    }
  },

  updateLanguage(roomId, language) {
    const room = rooms.get(roomId);
    if (room) {
      room.language = language;
      this._saveToDBImmediately(roomId);
    }
  },

  addChatMessage(roomId, message) {
    const room = rooms.get(roomId);
    if (!room) return;

    const sender = message.username || message.sender || "Anonymous";
    const text = message.message || message.text || "";
    const timestamp = message.timestamp || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    if (!text.trim()) return;

    const normalizedMsg = {
      id: message.id || Date.now(),
      sender,
      username: sender,
      text,
      message: text,
      timestamp,
    };

    room.chatHistory.push(normalizedMsg);
    if (room.chatHistory.length > 100) {
      room.chatHistory = room.chatHistory.slice(-100);
    }

    // Persist chat message asynchronously to MongoDB
    Message.create({
      roomId,
      sender,
      senderId: message.userId && mongoose.Types.ObjectId.isValid(message.userId) ? message.userId : null,
      text,
      timestamp,
    }).catch((err) => {
      console.error("[MongoDB Error] Failed to persist chat message:", err.message);
    });
  },

  updateSelectedProblem(roomId, problemId) {
    const room = rooms.get(roomId);
    if (room) room.selectedProblemId = problemId;
  },

  _debounceSaveToDB(roomId) {
    if (dbSaveTimeouts.has(roomId)) {
      clearTimeout(dbSaveTimeouts.get(roomId));
    }
    const timeout = setTimeout(() => {
      this._saveToDBImmediately(roomId);
      dbSaveTimeouts.delete(roomId);
    }, 1500); // Debounce DB writes by 1.5s
    dbSaveTimeouts.set(roomId, timeout);
  },

  async _saveToDBImmediately(roomId, ownerId = null) {
    const room = rooms.get(roomId);
    if (!room) return;
    try {
      const updateData = {
        roomId,
        code: room.code,
        language: room.language,
        title: room.title || `Room ${roomId}`,
      };

      const targetOwner = ownerId || room.ownerId;
      if (targetOwner && mongoose.Types.ObjectId.isValid(targetOwner)) {
        updateData.owner = targetOwner;
        room.ownerId = targetOwner;
      }

      await Room.findOneAndUpdate(
        { roomId },
        updateData,
        { upsert: true, new: true }
      );
    } catch (err) {
      console.error("[MongoDB Error] Failed to save room:", err.message);
    }
  },

  // ── INSTRUCTOR MODE METHODS ─────────────────────────────────
  startInstructorMode(roomId, socketId) {
    const room = this._getOrCreate(roomId);
    room.instructorId = socketId;
    room.instructorMode = true;
    room.sessionStartTime = Date.now();
    room.handRaises.clear();
    room.grantedStudents.clear();
    room.annotations = [];
    return this.getRoomState(roomId);
  },

  endInstructorMode(roomId) {
    const room = rooms.get(roomId);
    if (!room) return null;
    room.instructorId = null;
    room.instructorMode = false;
    room.sessionStartTime = null;
    room.handRaises.clear();
    room.grantedStudents.clear();
    room.annotations = [];
    return this.getRoomState(roomId);
  },

  raiseHand(roomId, socketId, username) {
    const room = rooms.get(roomId);
    if (!room || !room.instructorMode) return null;
    room.handRaises.set(socketId, { socketId, username, timestamp: Date.now() });
    return Array.from(room.handRaises.values());
  },

  lowerHand(roomId, socketId) {
    const room = rooms.get(roomId);
    if (!room) return null;
    room.handRaises.delete(socketId);
    return Array.from(room.handRaises.values());
  },

  grantPermission(roomId, studentSocketId) {
    const room = rooms.get(roomId);
    if (!room) return false;
    room.grantedStudents.add(studentSocketId);
    room.handRaises.delete(studentSocketId);
    return true;
  },

  revokePermission(roomId, studentSocketId) {
    const room = rooms.get(roomId);
    if (!room) return false;
    room.grantedStudents.delete(studentSocketId);
    return true;
  },

  addAnnotation(roomId, annotation) {
    const room = rooms.get(roomId);
    if (!room) return [];
    room.annotations.push(annotation);
    return room.annotations;
  },

  clearAnnotations(roomId) {
    const room = rooms.get(roomId);
    if (!room) return [];
    room.annotations = [];
    return [];
  },

  updateInstructorState(roomId, partialState) {
    const room = rooms.get(roomId);
    if (!room) return;
    room.instructorState = { ...room.instructorState, ...partialState };
  },

  // Check if a socket is allowed to edit code or state
  canEdit(roomId, socketId) {
    const room = rooms.get(roomId);
    if (!room || !room.instructorMode) return true; // Normal mode: everyone can edit
    return room.instructorId === socketId || room.grantedStudents.has(socketId);
  },
};

module.exports = { roomManager };