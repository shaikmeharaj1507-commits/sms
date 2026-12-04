const mongoose = require('mongoose');
const PlatformNotice = require('../models/PlatformNotice');
const Institution = require('../models/Institution');
const { emitRealtimeEvent } = require('../utils/realtimeEvents');

const MAX_ATTACHMENTS = 5;
const MAX_ATTACHMENT_BYTES = 2 * 1024 * 1024;
const MAX_DATA_URL_CHARS = 3 * 1024 * 1024;
const VALID_CATEGORIES = ['PAYMENT_DUE', 'ACCESS_WARNING', 'SUBSCRIPTION', 'SUPPORT', 'ANNOUNCEMENT', 'GENERAL'];
const VALID_PRIORITIES = ['Normal', 'Important', 'Urgent'];

function sanitizeAttachments(rawAttachments) {
  if (rawAttachments === undefined || rawAttachments === null) {
    return { attachments: [] };
  }
  if (!Array.isArray(rawAttachments)) {
    return { error: 'Attachments must be provided as an array.' };
  }
  if (rawAttachments.length > MAX_ATTACHMENTS) {
    return { error: `You can attach up to ${MAX_ATTACHMENTS} files per message.` };
  }

  const sanitized = [];
  for (const item of rawAttachments) {
    if (!item || typeof item !== 'object') {
      return { error: 'Invalid attachment payload.' };
    }
    const name = String(item.name || '').trim().slice(0, 180);
    const mimeType = String(item.mimeType || 'application/octet-stream').trim().slice(0, 120);
    const dataUrl = String(item.dataUrl || '').trim();
    const declaredSize = Number(item.size) || 0;

    if (!name || !dataUrl.startsWith('data:')) {
      return { error: `Attachment "${name || 'file'}" must include a valid file name and data payload.` };
    }
    if (dataUrl.length > MAX_DATA_URL_CHARS || declaredSize > MAX_ATTACHMENT_BYTES) {
      return { error: `Attachment "${name}" exceeds the 2 MB file size limit.` };
    }

    const base64Part = dataUrl.includes(',') ? dataUrl.split(',')[1] || '' : '';
    const approxBytes = declaredSize > 0 ? declaredSize : Math.floor((base64Part.length * 3) / 4);
    if (approxBytes > MAX_ATTACHMENT_BYTES) {
      return { error: `Attachment "${name}" exceeds the 2 MB file size limit.` };
    }

    sanitized.push({
      name,
      mimeType: mimeType || 'application/octet-stream',
      size: approxBytes,
      dataUrl,
    });
  }

  return { attachments: sanitized };
}

function normalizeCategory(role, category) {
  const upper = String(category || 'ANNOUNCEMENT').toUpperCase();
  const safe = VALID_CATEGORIES.includes(upper) ? upper : 'ANNOUNCEMENT';
  if (role !== 'SUPER_ADMIN' && safe === 'PAYMENT_DUE') {
    return 'SUBSCRIPTION';
  }
  return safe;
}

function normalizePriority(priority) {
  const match = VALID_PRIORITIES.find((p) => p.toLowerCase() === String(priority || '').trim().toLowerCase());
  return match || 'Normal';
}

exports.getPlatformNotices = async (req, res, next) => {
  try {
    const role = String(req.user?.role || '').toUpperCase();
    const { institutionId, direction, category, status, search } = req.query;

    const baseConditions = [];
    const filterConditions = [];
    let ownInstId = null;

    if (role === 'SUPER_ADMIN') {
      baseConditions.push({
        $or: [
          { isDraft: { $ne: true } },
          { isDraft: true, direction: 'SUPER_ADMIN_TO_SCHOOL' },
        ],
      });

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
      ownInstId = req.tenantId || req.user?.institutionId;
      if (!ownInstId) {
        return res.status(403).json({ success: false, message: 'No institution linked to your account.' });
      }
      baseConditions.push({
        $or: [
          { isDraft: { $ne: true }, targetInstitutionId: ownInstId },
          { isDraft: { $ne: true }, direction: 'SUPER_ADMIN_TO_SCHOOL', targetAllInstitutions: true },
          { isDraft: true, direction: 'SCHOOL_TO_SUPER_ADMIN', targetInstitutionId: ownInstId },
        ],
      });
    }

    if (direction && ['SUPER_ADMIN_TO_SCHOOL', 'SCHOOL_TO_SUPER_ADMIN'].includes(String(direction))) {
      filterConditions.push({ direction: String(direction) });
    }
    if (category && String(category).toUpperCase() !== 'ALL') {
      filterConditions.push({ category: String(category).toUpperCase() });
    }

    const upperStatus = String(status || '').toUpperCase();
    if (upperStatus === 'DRAFT') {
      filterConditions.push({
        $or: [{ isDraft: true }, { status: 'DRAFT' }],
      });
    } else if (['OPEN', 'ACKNOWLEDGED', 'RESOLVED'].includes(upperStatus)) {
      filterConditions.push({
        isDraft: { $ne: true },
        status: upperStatus,
      });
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
          { 'replies.message': regex },
          { 'replies.senderName': regex },
        ],
      });
    }

    const baseQuery = baseConditions.length > 0 ? { $and: baseConditions } : {};
    const allConditions = [...baseConditions, ...filterConditions];
    const query = allConditions.length > 0 ? { $and: allConditions } : {};

    const [rawNotices, summaryDocs] = await Promise.all([
      PlatformNotice.find(query).sort({ updatedAt: -1, createdAt: -1 }).lean(),
      PlatformNotice.find(baseQuery).select('direction status category isDraft').lean(),
    ]);

    const notices = rawNotices.map((notice) => {
      if (role !== 'SUPER_ADMIN' && notice.targetAllInstitutions && Array.isArray(notice.replies)) {
        return {
          ...notice,
          replies: notice.replies.filter(
            (reply) =>
              String(reply.senderRole || '').toUpperCase() === 'SUPER_ADMIN' ||
              String(reply.institutionId || '') === String(ownInstId || '')
          ),
        };
      }
      return notice;
    });

    const publishedDocs = summaryDocs.filter((n) => !n.isDraft && n.status !== 'DRAFT');
    const draftDocs = summaryDocs.filter((n) => Boolean(n.isDraft) || n.status === 'DRAFT');

    const summary = {
      total: publishedDocs.length,
      open: publishedDocs.filter((n) => n.status === 'OPEN').length,
      toSchools: publishedDocs.filter((n) => n.direction === 'SUPER_ADMIN_TO_SCHOOL').length,
      fromSchools: publishedDocs.filter((n) => n.direction === 'SCHOOL_TO_SUPER_ADMIN').length,
      paymentDue: publishedDocs.filter((n) => n.category === 'PAYMENT_DUE' && n.status !== 'RESOLVED').length,
      drafts: draftDocs.length,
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
      isDraft = false,
      attachments: rawAttachments,
    } = req.body;

    const draftMode = Boolean(isDraft);
    const trimmedTitle = String(title || '').trim();
    const trimmedMessage = String(message || '').trim();

    const { attachments, error: attachmentError } = sanitizeAttachments(rawAttachments);
    if (attachmentError) {
      return res.status(400).json({ success: false, message: attachmentError });
    }

    if (draftMode) {
      if (!trimmedTitle && !trimmedMessage && attachments.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Please enter a title, message, or file attachment before saving a draft.',
        });
      }
    } else if (!trimmedTitle || (!trimmedMessage && attachments.length === 0)) {
      return res.status(400).json({
        success: false,
        message: 'Title and either a message or file attachment are required.',
      });
    }

    const safeTitle = trimmedTitle || 'Untitled Draft Notice';
    const safeCategory = normalizeCategory(role, category);
    const safePriority = normalizePriority(priority);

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
        title: safeTitle,
        message: trimmedMessage,
        category: safeCategory,
        priority: safePriority,
        direction: 'SUPER_ADMIN_TO_SCHOOL',
        isDraft: draftMode,
        senderId: req.user._id,
        senderName: req.user.name || 'Platform Super Admin',
        senderEmail: req.user.email || '',
        senderRole: 'SUPER_ADMIN',
        targetInstitutionId: targetInst ? targetInst._id : null,
        targetInstitutionName: targetInst ? targetInst.name : 'All Active Schools',
        targetInstitutionCode: targetInst ? targetInst.code : 'ALL',
        targetAllInstitutions: sendToAll,
        status: draftMode ? 'DRAFT' : 'OPEN',
        attachments,
      });

      if (!draftMode) {
        emitRealtimeEvent({
          event: 'platform_notice_updated',
          roles: ['INSTITUTION_ADMIN', 'PRINCIPAL', 'ADMIN'],
          institutionId: targetInst ? targetInst._id : null,
          data: { noticeId: notice._id, targetAllInstitutions: sendToAll, direction: notice.direction },
        });
      }

      return res.status(201).json({
        success: true,
        message: draftMode
          ? 'Draft saved privately to Super Admin workspace.'
          : sendToAll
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
      title: safeTitle,
      message: trimmedMessage,
      category: safeCategory,
      priority: safePriority,
      direction: 'SCHOOL_TO_SUPER_ADMIN',
      isDraft: draftMode,
      senderId: req.user._id,
      senderName: req.user.name || 'Institution Admin',
      senderEmail: req.user.email || '',
      senderRole: role,
      targetInstitutionId: ownInstId,
      targetInstitutionName: ownInst?.name || 'Institution',
      targetInstitutionCode: ownInst?.code || '',
      targetAllInstitutions: false,
      status: draftMode ? 'DRAFT' : 'OPEN',
      attachments,
    });

    if (!draftMode) {
      emitRealtimeEvent({
        event: 'platform_notice_updated',
        roles: ['SUPER_ADMIN'],
        institutionId: ownInstId,
        data: { noticeId: notice._id, direction: notice.direction, institutionId: String(ownInstId) },
      });
    }

    return res.status(201).json({
      success: true,
      message: draftMode ? 'Draft saved privately for your institution.' : 'Message sent to Platform Super Admin.',
      notice,
    });
  } catch (err) {
    next(err);
  }
};

exports.updatePlatformNotice = async (req, res, next) => {
  try {
    const role = String(req.user?.role || '').toUpperCase();
    const notice = await PlatformNotice.findById(req.params.id);
    if (!notice) {
      return res.status(404).json({ success: false, message: 'Platform notice not found.' });
    }

    if (role === 'SUPER_ADMIN') {
      if (notice.direction !== 'SUPER_ADMIN_TO_SCHOOL') {
        return res.status(403).json({ success: false, message: 'Super Admin can only edit Super Admin notices or drafts.' });
      }
    } else {
      const ownInstId = String(req.tenantId || req.user?.institutionId || '');
      if (notice.direction !== 'SCHOOL_TO_SUPER_ADMIN' || String(notice.targetInstitutionId || '') !== ownInstId) {
        return res.status(403).json({ success: false, message: 'You can only edit notices authored by your institution.' });
      }
    }

    const {
      title,
      message,
      category,
      priority,
      targetInstitutionId,
      targetAllInstitutions,
      attachments: rawAttachments,
      isDraft,
      publish = false,
    } = req.body;

    const wasDraft = Boolean(notice.isDraft) || notice.status === 'DRAFT';
    const nextDraftState = publish ? false : isDraft !== undefined ? Boolean(isDraft) : wasDraft;

    if (rawAttachments !== undefined) {
      const { attachments, error: attachmentError } = sanitizeAttachments(rawAttachments);
      if (attachmentError) {
        return res.status(400).json({ success: false, message: attachmentError });
      }
      notice.attachments = attachments;
    }

    if (title !== undefined) notice.title = String(title).trim();
    if (message !== undefined) notice.message = String(message).trim();
    if (category !== undefined) notice.category = normalizeCategory(role, category);
    if (priority !== undefined) notice.priority = normalizePriority(priority);

    if (role === 'SUPER_ADMIN' && (targetInstitutionId !== undefined || targetAllInstitutions !== undefined)) {
      const sendToAll = Boolean(targetAllInstitutions) || targetInstitutionId === 'ALL' || !targetInstitutionId;
      if (sendToAll) {
        notice.targetInstitutionId = null;
        notice.targetInstitutionName = 'All Active Schools';
        notice.targetInstitutionCode = 'ALL';
        notice.targetAllInstitutions = true;
      } else {
        if (!mongoose.Types.ObjectId.isValid(String(targetInstitutionId))) {
          return res.status(400).json({ success: false, message: 'Invalid target institution selected.' });
        }
        const targetInst = await Institution.findById(targetInstitutionId);
        if (!targetInst) {
          return res.status(404).json({ success: false, message: 'Target institution not found.' });
        }
        notice.targetInstitutionId = targetInst._id;
        notice.targetInstitutionName = targetInst.name;
        notice.targetInstitutionCode = targetInst.code;
        notice.targetAllInstitutions = false;
      }
    }

    if (!nextDraftState && (!String(notice.title || '').trim() || (!String(notice.message || '').trim() && notice.attachments.length === 0))) {
      return res.status(400).json({
        success: false,
        message: 'Title and either a message or file attachment are required before sending.',
      });
    }
    if (!String(notice.title || '').trim()) {
      notice.title = 'Untitled Draft Notice';
    }

    notice.isDraft = nextDraftState;
    if (nextDraftState) {
      notice.status = 'DRAFT';
    } else if (wasDraft || notice.status === 'DRAFT') {
      notice.status = 'OPEN';
    }

    await notice.save();

    if (!notice.isDraft) {
      emitRealtimeEvent({
        event: 'platform_notice_updated',
        roles: role === 'SUPER_ADMIN' ? ['INSTITUTION_ADMIN', 'PRINCIPAL', 'ADMIN'] : ['SUPER_ADMIN'],
        institutionId: notice.targetInstitutionId || null,
        data: {
          noticeId: notice._id,
          targetAllInstitutions: Boolean(notice.targetAllInstitutions),
          direction: notice.direction,
        },
      });
    }

    res.status(200).json({
      success: true,
      message: notice.isDraft
        ? 'Draft updated.'
        : wasDraft
          ? 'Draft dispatched successfully.'
          : 'Platform notice updated.',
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

    if (notice.isDraft || notice.status === 'DRAFT') {
      return res.status(400).json({ success: false, message: 'Publish a draft before changing its resolution status.' });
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

    emitRealtimeEvent({
      event: 'platform_notice_updated',
      roles: role === 'SUPER_ADMIN' ? ['INSTITUTION_ADMIN', 'PRINCIPAL', 'ADMIN'] : ['SUPER_ADMIN'],
      institutionId: notice.targetInstitutionId || null,
      data: {
        noticeId: notice._id,
        status: notice.status,
        targetAllInstitutions: Boolean(notice.targetAllInstitutions),
      },
    });

    res.status(200).json({ success: true, notice });
  } catch (err) {
    next(err);
  }
};

exports.addPlatformNoticeReply = async (req, res, next) => {
  try {
    const role = String(req.user?.role || '').toUpperCase();
    const { message, attachments: rawAttachments } = req.body;
    const notice = await PlatformNotice.findById(req.params.id);
    if (!notice) {
      return res.status(404).json({ success: false, message: 'Platform notice not found.' });
    }

    if (notice.isDraft || notice.status === 'DRAFT') {
      return res.status(400).json({ success: false, message: 'Replies cannot be posted on an unpublished draft.' });
    }

    let ownInstId = null;
    let ownInstName = '';
    if (role !== 'SUPER_ADMIN') {
      ownInstId = req.tenantId || req.user?.institutionId;
      const ownInstIdStr = String(ownInstId || '');
      const allowed =
        Boolean(notice.targetAllInstitutions) ||
        String(notice.targetInstitutionId || '') === ownInstIdStr;
      if (!ownInstIdStr || !allowed) {
        return res.status(403).json({ success: false, message: 'Access denied.' });
      }
      const inst = req.institution || (await Institution.findById(ownInstId).select('name').lean());
      ownInstName = inst?.name || 'Institution';
    }

    const trimmedMessage = String(message || '').trim();
    const { attachments, error: attachmentError } = sanitizeAttachments(rawAttachments);
    if (attachmentError) {
      return res.status(400).json({ success: false, message: attachmentError });
    }

    if (!trimmedMessage && attachments.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Reply message or attachment is required.',
      });
    }

    const replyEntry = {
      senderId: req.user?._id || null,
      senderName: req.user?.name || (role === 'SUPER_ADMIN' ? 'Platform Super Admin' : 'Institution Admin'),
      senderEmail: req.user?.email || '',
      senderRole: role,
      institutionId: role === 'SUPER_ADMIN' ? null : ownInstId,
      institutionName: role === 'SUPER_ADMIN' ? 'Platform Super Admin' : ownInstName,
      message: trimmedMessage,
      attachments,
      createdAt: new Date(),
    };

    notice.replies.push(replyEntry);
    notice.lastRepliedAt = replyEntry.createdAt;
    if (notice.status === 'RESOLVED') {
      notice.status = 'OPEN';
    }
    await notice.save();

    emitRealtimeEvent({
      event: 'platform_notice_updated',
      roles: role === 'SUPER_ADMIN' ? ['INSTITUTION_ADMIN', 'PRINCIPAL', 'ADMIN'] : ['SUPER_ADMIN'],
      institutionId: role === 'SUPER_ADMIN' ? notice.targetInstitutionId || null : ownInstId,
      data: {
        noticeId: notice._id,
        replyAdded: true,
        targetAllInstitutions: role === 'SUPER_ADMIN' ? Boolean(notice.targetAllInstitutions) : false,
        direction: notice.direction,
      },
    });

    const plainNotice = notice.toObject();
    if (role !== 'SUPER_ADMIN' && plainNotice.targetAllInstitutions && Array.isArray(plainNotice.replies)) {
      plainNotice.replies = plainNotice.replies.filter(
        (reply) =>
          String(reply.senderRole || '').toUpperCase() === 'SUPER_ADMIN' ||
          String(reply.institutionId || '') === String(ownInstId || '')
      );
    }

    res.status(201).json({
      success: true,
      message: 'Reply posted.',
      reply: plainNotice.replies[plainNotice.replies.length - 1],
      notice: plainNotice,
    });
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
