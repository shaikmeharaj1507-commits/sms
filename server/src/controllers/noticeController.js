const mongoose = require('mongoose');
const Notice = require('../models/Notice');

const checkDbConnection = (res) => {
  if (mongoose.connection.readyState !== 1) {
    res.status(503).json({
      success: false,
      message: 'Database is currently disconnected. Please check database connection.',
    });
    return false;
  }
  return true;
};

// Get all active notices
exports.getNotices = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const notices = await Notice.find({ status: 'Active' }).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: notices.length,
      notices,
    });
  } catch (error) {
    next(error);
  }
};

// Create a new circular/notice (Only Principal or Admin)
exports.createNotice = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { title, content, audience = 'All Students & Faculty', priority = 'Normal' } = req.body;

    if (!title || !content) {
      return res.status(400).json({
        success: false,
        message: 'Notice title and content are required.',
      });
    }

    const author = req.user?.role === 'PRINCIPAL' ? 'Principal Office' : (req.user?.name || 'Administration');
    const authorEmail = req.user?.email || 'admin@apexacademy.edu';

    const notice = await Notice.create({
      title: title.trim(),
      content: content.trim(),
      audience: audience.trim(),
      author,
      authorEmail,
      priority,
      date: new Date().toISOString().split('T')[0],
      status: 'Active',
    });

    res.status(201).json({
      success: true,
      message: 'Circular successfully posted to Notice Board.',
      notice,
    });
  } catch (error) {
    next(error);
  }
};

// Delete a notice (Only Principal or Admin)
exports.deleteNotice = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const notice = await Notice.findByIdAndDelete(req.params.id);
    if (!notice) {
      return res.status(404).json({
        success: false,
        message: 'Notice not found.',
      });
    }

    res.status(200).json({
      success: true,
      message: 'Notice circular removed successfully.',
    });
  } catch (error) {
    next(error);
  }
};

