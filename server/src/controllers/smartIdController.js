const crypto = require('crypto');
const SmartIdCredential = require('../models/SmartIdCredential');
const Student = require('../models/Student');
const Teacher = require('../models/Teacher');
const StudentHealthProfile = require('../models/StudentHealthProfile');
const LeaveRequest = require('../models/LeaveRequest');
const HostelOutpass = require('../models/HostelOutpass');
const BookIssue = require('../models/BookIssue');
const Institution = require('../models/Institution');
const InstitutionSetting = require('../models/InstitutionSetting');
const { resolveStudentForUser } = require('../utils/resolveStudentForUser');
const { logAudit } = require('../utils/auditLogger');
const { emitRealtimeEvent } = require('../utils/realtimeEvents');

const getSigningSecret = () => process.env.JWT_SECRET || process.env.REFRESH_TOKEN_SECRET || 'sms-smart-id-hmac-secret';

const buildSignedQrToken = ({ institutionId, cardCode, tokenSecretVersion }) => {
  const payload = `${String(institutionId || 'tenant')}:${cardCode}:${tokenSecretVersion}`;
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(payload).digest('hex').slice(0, 16);
  return `EDU:${cardCode}:v${tokenSecretVersion}:${sig}`;
};

const parseQrInput = (raw = '') => {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return { cardCode: '', token: '' };
  if (trimmed.startsWith('EDU:')) {
    const parts = trimmed.split(':');
    return { cardCode: parts[1] || '', token: trimmed };
  }
  return { cardCode: trimmed.toUpperCase(), token: '' };
};

exports.getMySmartCard = async (req, res, next) => {
  try {
    const role = String(req.user?.role || '').toUpperCase();
    const userEmail = String(req.user?.email || '').toLowerCase().trim();

    const [inst, setting] = await Promise.all([
      req.institution || (req.tenantId ? await Institution.findById(req.tenantId).lean() : null),
      InstitutionSetting.findOne().lean().catch(() => null),
    ]);

    const institutionBranding = {
      name: setting?.institutionName || inst?.name || 'Edu Sync Institution',
      code: setting?.institutionCode || inst?.code || '',
      logoUrl: setting?.logoUrl || inst?.logoUrl || '',
      address: setting?.address || inst?.address || '',
      principalName: setting?.principalName || '',
      phone: setting?.contactPhone || inst?.phone || '',
    };

    if (role === 'STUDENT' || role === 'PARENT') {
      const { student, awaitingApproval } = await resolveStudentForUser(req.user);
      if (!student || (role === 'PARENT' && awaitingApproval)) {
        return res.status(200).json({
          success: true,
          awaitingApproval: Boolean(awaitingApproval),
          credential: null,
          qrPayload: '',
          institutionBranding,
        });
      }

      const health = await StudentHealthProfile.findOne({ studentId: student._id }).lean().catch(() => null);
      let credential = await SmartIdCredential.findOne({
        $or: [{ studentId: student._id }, { holderEmail: String(student.email || '').toLowerCase().trim() }],
      });

      if (!credential) {
        const cardCode = `ID-STU-${String(student.studentId || student._id).replace(/[^A-Z0-9-]/gi, '').slice(-8).toUpperCase()}`;
        credential = await SmartIdCredential.create({
          ownerType: 'STUDENT',
          studentId: student._id,
          holderName: student.name,
          holderEmail: String(student.email || '').toLowerCase().trim(),
          holderRole: 'STUDENT',
          cardCode,
          gradeOrDesignation: `${student.gradeClass || 'Class'} ${student.section || ''}`.trim(),
          bloodGroup: health?.bloodGroup || '',
          emergencyPhone: health?.emergencyContactPhone || student.phone || '',
          issuedBy: institutionBranding.principalName || 'Institution System',
        });
      }

      const qrPayload = buildSignedQrToken({
        institutionId: req.tenantId || credential.institutionId,
        cardCode: credential.cardCode,
        tokenSecretVersion: credential.tokenSecretVersion,
      });

      return res.status(200).json({
        success: true,
        awaitingApproval: false,
        credential,
        qrPayload,
        institutionBranding,
        studentMeta: {
          rollNo: student.rollNo || '',
          studentId: student.studentId || '',
          gradeClass: student.gradeClass || '',
          section: student.section || '',
          studentType: student.studentType || 'Day Scholar',
          allergies: health?.allergies || 'None recorded',
        },
      });
    }

    // Staff / Faculty / Admin card
    const teacher = await Teacher.findOne({ email: userEmail }).lean().catch(() => null);
    let credential = await SmartIdCredential.findOne({
      $or: [{ userId: req.user._id }, { holderEmail: userEmail }],
    });

    if (!credential) {
      const prefix = String(req.user.role || 'STAFF').slice(0, 3).toUpperCase();
      const cardCode = `ID-${prefix}-${String(req.user._id).slice(-6).toUpperCase()}`;
      credential = await SmartIdCredential.create({
        ownerType: 'STAFF',
        userId: req.user._id,
        teacherId: teacher?._id || null,
        holderName: req.user.name,
        holderEmail: userEmail,
        holderRole: role,
        cardCode,
        gradeOrDesignation: teacher?.designation || role.replace(/_/g, ' '),
        emergencyPhone: teacher?.phone || req.user.phone || '',
        issuedBy: institutionBranding.principalName || 'Institution System',
      });
    }

    const qrPayload = buildSignedQrToken({
      institutionId: req.tenantId || credential.institutionId,
      cardCode: credential.cardCode,
      tokenSecretVersion: credential.tokenSecretVersion,
    });

    res.status(200).json({
      success: true,
      awaitingApproval: false,
      credential,
      qrPayload,
      institutionBranding,
    });
  } catch (err) {
    next(err);
  }
};

exports.listSmartCards = async (req, res, next) => {
  try {
    const cards = await SmartIdCredential.find().sort({ createdAt: -1 }).limit(150);
    const activeCount = cards.filter((c) => c.status === 'ACTIVE').length;
    const revokedCount = cards.filter((c) => c.status === 'REVOKED').length;

    res.status(200).json({
      success: true,
      stats: { total: cards.length, activeCount, revokedCount },
      cards,
    });
  } catch (err) {
    next(err);
  }
};

exports.regenerateSmartCard = async (req, res, next) => {
  try {
    const card = await SmartIdCredential.findById(req.params.id);
    if (!card) return res.status(404).json({ success: false, message: 'Smart ID credential not found.' });

    card.tokenSecretVersion = Number(card.tokenSecretVersion || 1) + 1;
    card.status = 'ACTIVE';
    card.issuedAt = new Date();
    card.issuedBy = req.user?.name || 'Admin';
    await card.save();

    await logAudit({
      actor: req.user?.name || 'Admin',
      actorEmail: req.user?.email,
      actorRole: req.user?.role,
      action: 'REGENERATE_SMART_ID',
      resource: `${card.holderName} (${card.cardCode} v${card.tokenSecretVersion})`,
      req,
    });

    emitRealtimeEvent({
      event: 'smart_id_updated',
      roles: ['SECURITY', 'NURSE', 'LIBRARIAN', 'PRINCIPAL', 'INSTITUTION_ADMIN'],
      emails: [card.holderEmail],
      data: { action: 'REGENERATED', cardCode: card.cardCode },
    });

    res.status(200).json({ success: true, message: `Regenerated ID pass ${card.cardCode} (v${card.tokenSecretVersion}).`, card });
  } catch (err) {
    next(err);
  }
};

exports.revokeSmartCard = async (req, res, next) => {
  try {
    const card = await SmartIdCredential.findById(req.params.id);
    if (!card) return res.status(404).json({ success: false, message: 'Smart ID credential not found.' });

    card.status = 'REVOKED';
    await card.save();

    emitRealtimeEvent({
      event: 'smart_id_updated',
      roles: ['SECURITY', 'NURSE', 'LIBRARIAN', 'PRINCIPAL', 'INSTITUTION_ADMIN'],
      emails: [card.holderEmail],
      data: { action: 'REVOKED', cardCode: card.cardCode },
    });

    res.status(200).json({ success: true, message: `Revoked ID pass ${card.cardCode}.`, card });
  } catch (err) {
    next(err);
  }
};

exports.verifySmartCard = async (req, res, next) => {
  try {
    const { qrOrCode = '', scanContext = 'GATE_CHECK' } = req.body;
    const { cardCode, token } = parseQrInput(qrOrCode);
    if (!cardCode) {
      return res.status(400).json({ success: false, message: 'Provide a valid Smart ID QR token or Card Code.' });
    }

    const card = await SmartIdCredential.findOne({ cardCode });
    if (!card) {
      return res.status(404).json({ success: false, verified: false, message: `No Smart ID found for "${cardCode}".` });
    }

    if (card.status !== 'ACTIVE') {
      return res.status(403).json({
        success: false,
        verified: false,
        message: `ID Card ${card.cardCode} is REVOKED. Deny entry and escalate to Administration.`,
        card,
      });
    }

    if (token) {
      const expected = buildSignedQrToken({
        institutionId: req.tenantId || card.institutionId,
        cardCode: card.cardCode,
        tokenSecretVersion: card.tokenSecretVersion,
      });
      if (token !== expected) {
        return res.status(403).json({
          success: false,
          verified: false,
          message: 'Cryptographic QR signature mismatch or superseded card version.',
        });
      }
    }

    let liveContext = {};
    if (card.ownerType === 'STUDENT' && card.studentId) {
      const [student, health, approvedLeave, activeOutpass, activeBooksCount] = await Promise.all([
        Student.findById(card.studentId).lean(),
        StudentHealthProfile.findOne({ studentId: card.studentId }).lean().catch(() => null),
        LeaveRequest.findOne({ applicantEmail: card.holderEmail, status: 'APPROVED' }).sort({ updatedAt: -1 }).lean().catch(() => null),
        HostelOutpass.findOne({ studentEmail: card.holderEmail, status: { $in: ['APPROVED', 'OUT'] } }).sort({ updatedAt: -1 }).lean().catch(() => null),
        BookIssue.countDocuments({ borrowerEmail: card.holderEmail, status: 'ISSUED' }).catch(() => 0),
      ]);
      liveContext = {
        student,
        healthSummary: health ? { bloodGroup: health.bloodGroup, allergies: health.allergies, chronicConditions: health.chronicConditions } : null,
        approvedLeave: approvedLeave ? { leaveId: approvedLeave.leaveId, fromDate: approvedLeave.fromDate, toDate: approvedLeave.toDate } : null,
        activeOutpass: activeOutpass ? { outpassId: activeOutpass._id, status: activeOutpass.status, destination: activeOutpass.destination } : null,
        activeBooksCount,
      };
    }

    card.lastScannedAt = new Date();
    card.lastScannedBy = req.user?.name || req.user?.role || 'Campus Desk';
    card.lastScanContext = String(scanContext || 'GATE_CHECK');
    await card.save();

    emitRealtimeEvent({
      event: 'smart_id_updated',
      roles: ['SECURITY', 'NURSE', 'LIBRARIAN', 'PRINCIPAL', 'INSTITUTION_ADMIN'],
      data: { action: 'SCANNED', cardCode: card.cardCode, context: card.lastScanContext },
    });

    res.status(200).json({
      success: true,
      verified: true,
      message: `Verified ACTIVE Smart ID for ${card.holderName} (${card.cardCode}).`,
      card,
      liveContext,
    });
  } catch (err) {
    next(err);
  }
};
