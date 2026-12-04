const mongoose = require('mongoose');

/**
 * Middleware that ensures MongoDB is connected before handling database-backed API routes.
 */
const requireDb = (req, res, next) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      success: false,
      message: 'Database is currently disconnected. Please check database connection.',
    });
  }
  return next();
};

module.exports = { requireDb };
