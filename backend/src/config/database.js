// ============================================================
// config/database.js — MongoDB Atlas Connection Setup
// ============================================================

const mongoose = require("mongoose");

/**
 * Connects to MongoDB Atlas asynchronously using process.env.MONGODB_URI.
 * Syncs indexes to fix sparse index collisions.
 */
const connectDB = async () => {
  const mongoURI = process.env.MONGODB_URI;

  if (!mongoURI) {
    console.warn("⚠️ [MongoDB] MONGODB_URI is missing in .env. Skipping database connection.");
    return;
  }

  try {
    const conn = await mongoose.connect(mongoURI);
    console.log(`✅ [MongoDB] Atlas Connected Successfully: ${conn.connection.host}`);

    // Safely sync indexes to resolve any old duplicate key collisions on sparse indexes
    try {
      const User = require("../models/User");
      await User.syncIndexes();
      console.log("✅ [MongoDB] User model indexes synced successfully.");
    } catch (idxErr) {
      console.warn("⚠️ [MongoDB] Index sync warning:", idxErr.message);
    }
  } catch (error) {
    console.error(`❌ [MongoDB] Connection Failure: ${error.message}`);
  }
};

module.exports = connectDB;
