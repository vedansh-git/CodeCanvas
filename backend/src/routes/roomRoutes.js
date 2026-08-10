const express = require("express");
const Room = require("../models/Room");
const Message = require("../models/Message");
const Submission = require("../models/Submission");
const { requireAuth, optionalAuth } = require("../middleware/authMiddleware");

const router = express.Router();

// ── 1. Get Saved Rooms for Authenticated User (Must be BEFORE /:roomId) ──────
router.get("/user/my-rooms", requireAuth, async (req, res) => {
  try {
    const rooms = await Room.find({ owner: req.user._id }).sort({ updatedAt: -1 });
    res.json({ rooms });
  } catch (err) {
    console.error("Get user rooms error:", err);
    res.status(500).json({ error: "Failed to fetch user rooms." });
  }
});

// ── 2. Get User Submissions / Code Execution Logs (Must be BEFORE /:roomId) ──
router.get("/user/submissions", requireAuth, async (req, res) => {
  try {
    const submissions = await Submission.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(20);
    res.json({ submissions });
  } catch (err) {
    console.error("Get submissions error:", err);
    res.status(500).json({ error: "Failed to fetch submission history." });
  }
});

// ── 3. Save or Update Room ──────────────────────────────────────────────────
router.post("/save", optionalAuth, async (req, res) => {
  try {
    const { roomId, title, code, language } = req.body;

    if (!roomId) {
      return res.status(400).json({ error: "roomId is required" });
    }

    let room = await Room.findOne({ roomId });

    if (!room) {
      room = new Room({
        roomId,
        title: title || `Room ${roomId}`,
        code: code || "",
        language: language || "javascript",
        owner: req.user ? req.user._id : null,
      });
    } else {
      if (code !== undefined) room.code = code;
      if (language !== undefined) room.language = language;
      if (title !== undefined) room.title = title;
      if (req.user && !room.owner) {
        room.owner = req.user._id;
      }
    }

    await room.save();

    res.json({
      message: "Room saved successfully",
      room,
    });
  } catch (err) {
    console.error("Save room error:", err);
    res.status(500).json({ error: "Failed to save room." });
  }
});

// ── 4. Get Room by roomId (with messages) ───────────────────────────────────
router.get("/:roomId", optionalAuth, async (req, res) => {
  try {
    const { roomId } = req.params;

    const room = await Room.findOne({ roomId }).populate("owner", "name email avatar");
    const messages = await Message.find({ roomId }).sort({ createdAt: 1 }).limit(100);

    if (!room) {
      return res.status(404).json({ error: "Room not found in database." });
    }

    res.json({
      room,
      messages,
    });
  } catch (err) {
    console.error("Get room error:", err);
    res.status(500).json({ error: "Failed to fetch room." });
  }
});

module.exports = router;
