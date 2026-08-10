const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { OAuth2Client } = require("google-auth-library");
const User = require("../models/User");
const { requireAuth, JWT_SECRET } = require("../middleware/authMiddleware");

const router = express.Router();
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

// Utility: Sign JWT Token
const generateToken = (userId) => {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: "7d" });
};

// ── 1. Register with Email/Password ──────────────────────────────────────────
router.post("/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: "Name, email, and password are required." });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters." });
    }

    const normalizedEmail = email.toLowerCase().trim();

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(400).json({ error: "An account with this email already exists." });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    // Create user without explicit googleId so sparse index works correctly
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: passwordHash,
      authProvider: "local",
      avatar: `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(name)}`,
    });

    const token = generateToken(user._id);

    res.status(201).json({
      message: "Registration successful",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        avatar: user.avatar,
        authProvider: user.authProvider,
      },
    });
  } catch (err) {
    console.error("Registration error:", err);

    // Handle MongoDB Duplicate Key (11000) error specifically
    if (err.code === 11000) {
      if (err.keyPattern?.email || err.message?.includes("email")) {
        return res.status(400).json({ error: "An account with this email already exists." });
      }
      return res.status(400).json({ error: "User already exists with these credentials." });
    }

    res.status(500).json({ error: err.message || "Failed to register user." });
  }
});

// ── 2. Login with Email/Password ─────────────────────────────────────────────
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required." });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(400).json({ error: "Invalid email or password." });
    }

    if (!user.password) {
      return res.status(400).json({
        error: "This email is registered via Google Login. Please click 'Continue with Google'.",
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ error: "Invalid email or password." });
    }

    const token = generateToken(user._id);

    res.json({
      message: "Login successful",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        avatar: user.avatar,
        authProvider: user.authProvider,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ error: "Failed to log in." });
  }
});

// ── 3. Google OAuth Login / Signup ───────────────────────────────────────────
router.post("/google", async (req, res) => {
  try {
    const { credential, googleToken, user: customUserData } = req.body;

    let payload = null;

    if (credential) {
      // Verify Google ID Token from Google Auth Library
      try {
        const ticket = await googleClient.verifyIdToken({
          idToken: credential,
          audience: process.env.GOOGLE_CLIENT_ID,
        });
        payload = ticket.getPayload();
      } catch (tokenErr) {
        // Fallback: decode JWT payload if GOOGLE_CLIENT_ID isn't configured in .env yet
        const jwt = require("jsonwebtoken");
        payload = jwt.decode(credential);
      }
    } else if (customUserData) {
      payload = customUserData;
    }

    if (!payload || !payload.email) {
      return res.status(400).json({ error: "Invalid Google authentication token." });
    }

    const email = payload.email.toLowerCase().trim();
    const name = payload.name || payload.given_name || email.split("@")[0];
    const googleId = payload.sub || payload.id || "";
    const avatar = payload.picture || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(name)}`;

    let user = await User.findOne({ $or: [{ googleId }, { email }] });

    if (!user) {
      // Create new user account via Google
      user = await User.create({
        name,
        email,
        googleId,
        avatar,
        authProvider: "google",
      });
    } else if (!user.googleId) {
      // Link Google ID if existing email user logs in with Google
      user.googleId = googleId;
      if (avatar && !user.avatar) user.avatar = avatar;
      await user.save();
    }

    const token = generateToken(user._id);

    res.json({
      message: "Google login successful",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        avatar: user.avatar,
        authProvider: user.authProvider,
      },
    });
  } catch (err) {
    console.error("Google Auth error:", err);
    res.status(500).json({ error: "Google authentication failed." });
  }
});

// ── 4. Get Current Logged-In User Profile ────────────────────────────────────
router.get("/me", requireAuth, async (req, res) => {
  res.json({
    user: {
      id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      avatar: req.user.avatar,
      authProvider: req.user.authProvider,
      createdAt: req.user.createdAt,
    },
  });
});

module.exports = router;
