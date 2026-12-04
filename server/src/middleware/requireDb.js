const mongoose = require('mongoose');
const connectDB = require('../config/db');

/**
 * Middleware that ensures MongoDB is connected before handling database-backed API routes.
 * Waits briefly if Atlas connection is currently in progress (e.g., Render cold start).
 */
const requireDb = async (req, res, next) => {
  if (mongoose.connection.readyState === 1) {
    return next();
  }

  if (mongoose.connection.readyState === 0) {
    connectDB().catch(() => {});
  }

  for (let i = 0; i < 40; i++) {
    if (mongoose.connection.readyState === 1) {
      return next();
    }
    await new Promise((r) => setTimeout(r, 100));
  }

  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      success: false,
      message: 'Database is currently connecting or disconnected. Please retry in a few seconds.',
    });
  }
  return next();
};

module.exports = { requireDb };
