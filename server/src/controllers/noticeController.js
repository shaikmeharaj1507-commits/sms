const mongoose = require('mongoose');
const Notice = require('../models/Notice');
const { emitRealtimeEvent } = require('../utils/realtimeEvents');
const { requireTenantId } = require('../utils/tenantScope');

const audienceToRoles = (audience) => {
  const val = String(audience || '').toLowerCase();
  if (val.includes('parent') && !val.includes('all')) return ['PARENT', 'PRINCIPAL', 'INSTITUTION_ADMIN', 'ADMIN'];
  if (val.includes('faculty') && !val.includes('student') && !val.includes('all')) return ['TEACHER', 'WARDEN', 'LIBRARIAN', 'ACCOUNTANT', 'PRINCIPAL', 'INSTITUTION_ADMIN', 'ADMIN'];
  if (val.includes('student') && !val.includes('faculty') && !val.includes('all')) return ['STUDENT', 'PARENT', 'PRINCIPAL', 'INSTITUTION_ADMIN', 'ADMIN'];
  return ['INSTITUTION_ADMIN', 'PRINCIPAL', 'ADMIN', 'TEACHER', 'STUDENT', 'PARENT', 'ACCOUNTANT', 'LIBRARIAN', 'WARDEN'];
};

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
    const tenantId = requireTenantId(req, res);
    if (!tenantId) return;

    const { date } = req.query;
    const query = { status: 'Active', institutionId: tenantId };
    if (date) {
      query.date = String(date).trim();
    }

    const notices = await Notice.find(query).sort({ date: -1, createdAt: -1 });
    const userId = String(req.user?._id || '');
    const withReadState = notices.map((notice) => {
      const data = notice.toObject();
      data.isRead = (notice.readBy || []).some((receipt) => String(receipt.userId) === userId);
      return data;
    });
    const unreadCount = withReadState.filter((notice) => !notice.isRead).length;

    res.status(200).json({
      success: true,
      count: withReadState.length,
      unreadCount,
      notices: withReadState,
    });
  } catch (error) {
    next(error);
  }
};

exports.getUnreadNoticeCount = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;
    const tenantId = requireTenantId(req, res);
    if (!tenantId) return;
    const userId = req.user?._id;
    const count = await Notice.countDocuments({
      status: 'Active',
      institutionId: tenantId,
      readBy: { $not: { $elemMatch: { userId } } },
    });
    res.status(200).json({ success: true, unreadCount: count });
  } catch (error) {
    next(error);
  }
};

exports.markAllNoticesRead = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;
    const tenantId = requireTenantId(req, res);
    if (!tenantId) return;
    const userId = req.user?._id;
    const readAt = new Date();
    const result = await Notice.updateMany(
      {
        status: 'Active',
        institutionId: tenantId,
        readBy: { $not: { $elemMatch: { userId } } },
      },
      {
        $push: {
          readBy: {
            userId,
            email: String(req.user?.email || '').toLowerCase().trim(),
            readAt,
          },
        },
      }
    );
    res.status(200).json({ success: true, markedRead: result.modifiedCount || 0 });
  } catch (error) {
    next(error);
  }
};

// Create a new circular/notice (Only Principal or Admin)
exports.createNotice = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;
    const tenantId = requireTenantId(req, res);
    if (!tenantId) return;

    const { title, content, audience = 'All Students & Faculty', priority = 'Normal', date } = req.body;

    if (!title || !content) {
      return res.status(400).json({
        success: false,
        message: 'Notice title and content are required.',
      });
    }

    const author = req.user?.role === 'PRINCIPAL' ? 'Principal Office' : (req.user?.name || 'Administration');
    const authorEmail = req.user?.email || 'admin@institution.edu';
    const noticeDate = date && String(date).trim() ? String(date).trim() : new Date().toISOString().split('T')[0];

    const notice = await Notice.create({
      institutionId: tenantId,
      title: title.trim(),
      content: content.trim(),
      audience: audience.trim(),
      author,
      authorEmail,
      priority,
      date: noticeDate,
      status: 'Active',
    });

    res.status(201).json({
      success: true,
      message: `Circular successfully posted for ${noticeDate}.`,
      notice,
    });
    emitRealtimeEvent({
      event: 'notice_updated',
      roles: audienceToRoles(notice.audience),
      institutionId: tenantId,
      data: { noticeId: notice._id, date: notice.date },
    });
  } catch (error) {
    next(error);
  }
};

// Update a notice (Only Principal or Admin)
exports.updateNotice = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;
    const tenantId = requireTenantId(req, res);
    if (!tenantId) return;

    const { title, content, audience, priority, date } = req.body;
    const notice = await Notice.findOne({ _id: req.params.id, institutionId: tenantId });
    if (!notice) {
      return res.status(404).json({
        success: false,
        message: 'Notice not found.',
      });
    }

    if (title !== undefined) notice.title = String(title).trim();
    if (content !== undefined) notice.content = String(content).trim();
    if (audience !== undefined) notice.audience = String(audience).trim();
    if (priority !== undefined) notice.priority = priority;
    if (date !== undefined && String(date).trim()) notice.date = String(date).trim();

    await notice.save();

    emitRealtimeEvent({
      event: 'notice_updated',
      roles: audienceToRoles(notice.audience),
      institutionId: tenantId,
      data: { noticeId: notice._id, date: notice.date },
    });

    res.status(200).json({
      success: true,
      message: `Notice "${notice.title}" updated successfully.`,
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
    const tenantId = requireTenantId(req, res);
    if (!tenantId) return;

    const notice = await Notice.findOneAndDelete({ _id: req.params.id, institutionId: tenantId });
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

