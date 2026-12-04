const mongoose = require('mongoose');
const PlatformNotice = require('../models/PlatformNotice');
const Institution = require('../models/Institution');
const { emitRealtimeEvent } = require('../utils/realtimeEvents');

exports.getPlatformNotices = async (req, res, next) => {
  try {
    const role = String(req.user?.role || '').toUpperCase();
    const { institutionId, direction, category, status, search } = req.query;

    const baseConditions = [];
    const filterConditions = [];

    if (role === 'SUPER_ADMIN') {
      const normalizedInst = String(institutionId || '').trim();
      if (normalizedInst === 'BROADCAST') {
        filterConditions.push({ targetAllInstitutions: true });
      } else if (normalizedInst && normalizedInst !== 'ALL' && mongoose.Types.ObjectId.isValid(normalizedInst)) {
        const instObjectId = new mongoose.Types.ObjectId(normalizedInst);
        filterConditions.push({
          $or: [
            { targetInstitutionId: instObjectId },
            { createdByInstitutionId: instObjectId },
          ],
        });
      }
    } else {
      const ownInstId = req.tenantId || req.user?.institutionId;
      if (!ownInstId) {
        return res.status(403).json({ success: false, message: 'No institution linked to your account.' });
      }
      baseConditions.push({
        $or: [
          { targetInstitutionId: ownInstId },
          { direction: 'SUPER_ADMIN_TO_SCHOOL', targetAllInstitutions: true },
        ],
      });
    }

    if (direction && ['SUPER_ADMIN_TO_SCHOOL', 'SCHOOL_TO_SUPER_ADMIN'].includes(String(direction))) {
      filterConditions.push({ direction: String(direction) });
    }
    if (category && String(category).toUpperCase() !== 'ALL') {
      filterConditions.push({ category: String(category).toUpperCase() });
    }
    if (status && ['OPEN', 'ACKNOWLEDGED', 'RESOLVED'].includes(String(status).toUpperCase())) {
      filterConditions.push({ status: String(status).toUpperCase() });
    }

    const searchText = String(search || '').trim();
    if (searchText) {
      const escaped = searchText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filterConditions.push({
        $or: [
          { title: regex },
          { message: regex },
          { targetInstitutionName: regex },
          { targetInstitutionCode: regex },
          { senderName: regex },
        ],
      });
    }

    const baseQuery = baseConditions.length > 0 ? { $and: baseConditions } : {};
    const allConditions = [...baseConditions, ...filterConditions];
    const query = allConditions.length > 0 ? { $and: allConditions } : {};

    const [notices, summaryDocs] = await Promise.all([
      PlatformNotice.find(query).sort({ createdAt: -1 }).lean(),
      PlatformNotice.find(baseQuery).select('direction status category').lean(),
    ]);

    const summary = {
      total: summaryDocs.length,
      open: summaryDocs.filter((n) => n.status === 'OPEN').length,
      toSchools: summaryDocs.filter((n) => n.direction === 'SUPER_ADMIN_TO_SCHOOL').length,
      fromSchools: summaryDocs.filter((n) => n.direction === 'SCHOOL_TO_SUPER_ADMIN').length,
      paymentDue: summaryDocs.filter((n) => n.category === 'PAYMENT_DUE' && n.status !== 'RESOLVED').length,
    };

    res.status(200).json({
      success: true,
      count: notices.length,
      summary,
      notices,
    });
  } catch (err) {
    next(err);
  }
};

exports.createPlatformNotice = async (req, res, next) => {
  try {
    const role = String(req.user?.role || '').toUpperCase();
    const {
      title,
      message,
      category = 'ANNOUNCEMENT',
      priority = 'Normal',
      targetInstitutionId,
      targetAllInstitutions = false,
    } = req.body;

    if (!title || !message) {
      return res.status(400).json({ success: false, message: 'Title and message are required.' });
    }

    if (role === 'SUPER_ADMIN') {
      let targetInst = null;
      const sendToAll = Boolean(targetAllInstitutions) || targetInstitutionId === 'ALL' || !targetInstitutionId;
      if (!sendToAll) {
        if (!mongoose.Types.ObjectId.isValid(String(targetInstitutionId))) {
          return res.status(400).json({ success: false, message: 'Invalid target institution selected.' });
        }
        targetInst = await Institution.findById(targetInstitutionId);
        if (!targetInst) {
          return res.status(404).json({ success: false, message: 'Target institution not found.' });
        }
      }

      const notice = await PlatformNotice.create({
        title: String(title).trim(),
        message: String(message).trim(),
        category,
        priority,
        direction: 'SUPER_ADMIN_TO_SCHOOL',
        senderId: req.user._id,
        senderName: req.user.name || 'Platform Super Admin',
        senderEmail: req.user.email || '',
        senderRole: 'SUPER_ADMIN',
        targetInstitutionId: targetInst ? targetInst._id : null,
        targetInstitutionName: targetInst ? targetInst.name : 'All Active Schools',
        targetInstitutionCode: targetInst ? targetInst.code : 'ALL',
        targetAllInstitutions: sendToAll,
        status: 'OPEN',
      });

      emitRealtimeEvent({
        event: 'platform_notice_updated',
        roles: ['INSTITUTION_ADMIN', 'PRINCIPAL', 'ADMIN'],
        institutionId: targetInst ? targetInst._id : null,
        data: { noticeId: notice._id, targetAllInstitutions: sendToAll, direction: notice.direction },
      });

      return res.status(201).json({
        success: true,
        message: sendToAll
          ? 'Broadcast notice sent to all institutions.'
          : `Platform notice delivered to ${targetInst.name}.`,
        notice,
      });
    }

    // Institution Admin / Principal -> Super Admin
    const ownInstId = req.tenantId || req.user?.institutionId;
    if (!ownInstId) {
      return res.status(403).json({ success: false, message: 'No institution linked to your account.' });
    }
    const ownInst = req.institution || (await Institution.findById(ownInstId));

    const notice = await PlatformNotice.create({
      title: String(title).trim(),
      message: String(message).trim(),
      category: category === 'PAYMENT_DUE' ? 'SUBSCRIPTION' : category,
      priority,
      direction: 'SCHOOL_TO_SUPER_ADMIN',
      senderId: req.user._id,
      senderName: req.user.name || 'Institution Admin',
      senderEmail: req.user.email || '',
      senderRole: role,
      targetInstitutionId: ownInstId,
      targetInstitutionName: ownInst?.name || 'Institution',
      targetInstitutionCode: ownInst?.code || '',
      targetAllInstitutions: false,
      status: 'OPEN',
    });

    emitRealtimeEvent({
      event: 'platform_notice_updated',
      roles: ['SUPER_ADMIN'],
      institutionId: ownInstId,
      data: { noticeId: notice._id, direction: notice.direction, institutionId: String(ownInstId) },
    });

    return res.status(201).json({
      success: true,
      message: 'Message sent to Platform Super Admin.',
      notice,
    });
  } catch (err) {
    next(err);
  }
};

exports.updatePlatformNoticeStatus = async (req, res, next) => {
  try {
    const role = String(req.user?.role || '').toUpperCase();
    const { status } = req.body;
    if (!['OPEN', 'ACKNOWLEDGED', 'RESOLVED'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid notice status.' });
    }

    const notice = await PlatformNotice.findById(req.params.id);
    if (!notice) {
      return res.status(404).json({ success: false, message: 'Platform notice not found.' });
    }

    if (role !== 'SUPER_ADMIN') {
      const ownInstId = String(req.tenantId || req.user?.institutionId || '');
      const allowed =
        notice.targetAllInstitutions || String(notice.targetInstitutionId || '') === ownInstId;
      if (!allowed) {
        return res.status(403).json({ success: false, message: 'Access denied.' });
      }
    }

    notice.status = status;
    await notice.save();

    res.status(200).json({ success: true, notice });
  } catch (err) {
    next(err);
  }
};

exports.deletePlatformNotice = async (req, res, next) => {
  try {
    const role = String(req.user?.role || '').toUpperCase();
    const notice = await PlatformNotice.findById(req.params.id);
    if (!notice) {
      return res.status(404).json({ success: false, message: 'Platform notice not found.' });
    }

    if (role !== 'SUPER_ADMIN') {
      const ownInstId = String(req.tenantId || req.user?.institutionId || '');
      if (notice.direction !== 'SCHOOL_TO_SUPER_ADMIN' || String(notice.targetInstitutionId || '') !== ownInstId) {
        return res.status(403).json({ success: false, message: 'You can only remove notices sent by your institution.' });
      }
    }

    await PlatformNotice.findByIdAndDelete(notice._id);
    res.status(200).json({ success: true, message: 'Platform notice removed.' });
  } catch (err) {
    next(err);
  }
};
