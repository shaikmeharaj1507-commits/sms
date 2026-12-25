const CampusVisitor = require('../models/CampusVisitor');
const AdmissionInquiry = require('../models/AdmissionInquiry');
const Admission = require('../models/Admission');
const GatePassLog = require('../models/GatePassLog');
const Institution = require('../models/Institution');
const InstitutionSetting = require('../models/InstitutionSetting');
const { isGradeWithinRange, normalizeGradeRange } = require('../utils/gradeScope');
const { logAudit } = require('../utils/auditLogger');
const { emitRealtimeEvent } = require('../utils/realtimeEvents');

const resolveInstitutionGradeRange = async (req) => {
  const inst = req.institution || (req.tenantId ? await Institution.findById(req.tenantId).lean() : null);
  if (inst?.gradeRange) return normalizeGradeRange(inst.gradeRange);
  const setting = await InstitutionSetting.findOne().select('gradeRange').lean().catch(() => null);
  return normalizeGradeRange(setting?.gradeRange);
};

exports.getFrontDeskOverview = async (req, res, next) => {
  try {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [
      checkedInVisitors,
      todayVisitors,
      visitors,
      inquiries,
      pendingAdmissionsCount,
      gateLogs,
    ] = await Promise.all([
      CampusVisitor.countDocuments({ status: 'CHECKED_IN' }),
      CampusVisitor.countDocuments({ checkInAt: { $gte: startOfToday } }),
      CampusVisitor.find().sort({ checkInAt: -1 }).limit(50),
      AdmissionInquiry.find().sort({ createdAt: -1 }).limit(30),
      Admission.countDocuments({ status: { $in: ['SUBMITTED', 'UNDER_REVIEW', 'Pending'] } }),
      GatePassLog.find().sort({ verifiedAt: -1 }).limit(50).catch(() => []),
    ]);

    const openInquiries = inquiries.filter((i) => !['CONVERTED', 'CLOSED'].includes(i.status)).length;
    const convertedInquiries = inquiries.filter((i) => i.status === 'CONVERTED').length;

    res.status(200).json({
      success: true,
      data: {
        stats: {
          checkedInVisitors,
          todayVisitors,
          openInquiries,
          convertedInquiries,
          pendingAdmissionsCount,
        },
        visitors,
        inquiries,
        gateLogs,
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.getVisitors = async (req, res, next) => {
  try {
    const { status } = req.query;
    const query = status && status !== 'ALL' ? { status: String(status) } : {};
    const visitors = await CampusVisitor.find(query).sort({ checkInAt: -1 }).limit(100);
    res.status(200).json({ success: true, count: visitors.length, visitors, data: visitors });
  } catch (err) {
    next(err);
  }
};

exports.checkInVisitor = async (req, res, next) => {
  try {
    const { visitorName, phone, purpose, personToMeetName, personToMeetRole, idProofType, notes } = req.body;
    if (!visitorName || !phone || !personToMeetName) {
      return res.status(400).json({
        success: false,
        message: 'Visitor name, phone number, and person to meet are required.',
      });
    }

    const activeCount = await CampusVisitor.countDocuments({ status: 'CHECKED_IN' });
    const badgeNumber = `VIS-${String(Date.now()).slice(-4)}-${activeCount + 1}`;

    const visitor = await CampusVisitor.create({
      visitorName: String(visitorName).trim(),
      phone: String(phone).trim(),
      purpose: purpose || 'PARENT_MEETING',
      personToMeetName: String(personToMeetName).trim(),
      personToMeetRole: String(personToMeetRole || '').trim(),
      badgeNumber,
      idProofType: String(idProofType || 'Government ID').trim(),
      notes: String(notes || '').trim(),
      status: 'CHECKED_IN',
      checkInAt: new Date(),
      loggedBy: req.user?.name || 'Receptionist',
    });

    await logAudit({
      actor: req.user?.name || 'Receptionist',
      actorEmail: req.user?.email,
      actorRole: req.user?.role,
      action: 'VISITOR_CHECK_IN',
      resource: `${visitor.visitorName} (Badge ${visitor.badgeNumber})`,
      req,
    });

    emitRealtimeEvent({
      event: 'visitor_updated',
      roles: ['RECEPTIONIST', 'SECURITY', 'PRINCIPAL', 'INSTITUTION_ADMIN'],
      institutionId: visitor.institutionId || req.tenantId || req.user?.institutionId,
      data: { action: 'CHECK_IN', visitorId: visitor._id, badgeNumber: visitor.badgeNumber },
    });

    res.status(201).json({
      success: true,
      message: `Visitor checked in with pass ${visitor.badgeNumber}.`,
      visitor,
      data: visitor,
    });
  } catch (err) {
    next(err);
  }
};

exports.checkOutVisitor = async (req, res, next) => {
  try {
    const visitor = await CampusVisitor.findById(req.params.id);
    if (!visitor) return res.status(404).json({ success: false, message: 'Visitor record not found.' });

    visitor.status = 'CHECKED_OUT';
    visitor.checkOutAt = new Date();
    await visitor.save();

    emitRealtimeEvent({
      event: 'visitor_updated',
      roles: ['RECEPTIONIST', 'SECURITY', 'PRINCIPAL', 'INSTITUTION_ADMIN'],
      institutionId: visitor.institutionId || req.tenantId || req.user?.institutionId,
      data: { action: 'CHECK_OUT', visitorId: visitor._id },
    });

    res.status(200).json({ success: true, message: `${visitor.visitorName} checked out cleanly.`, visitor, data: visitor });
  } catch (err) {
    next(err);
  }
};

exports.getInquiries = async (req, res, next) => {
  try {
    const inquiries = await AdmissionInquiry.find().sort({ createdAt: -1 }).limit(100);
    res.status(200).json({ success: true, count: inquiries.length, inquiries, data: inquiries });
  } catch (err) {
    next(err);
  }
};

exports.createInquiry = async (req, res, next) => {
  try {
    const { applicantName, parentName, phone, email, targetGrade, source = 'WALK_IN', followUpDate, counselingNotes } = req.body;
    if (!applicantName || !parentName || !phone || !targetGrade) {
      return res.status(400).json({
        success: false,
        message: 'Applicant name, guardian name, phone, and target class are required.',
      });
    }

    const gradeRange = await resolveInstitutionGradeRange(req);
    if (!isGradeWithinRange(targetGrade, gradeRange)) {
      return res.status(400).json({
        success: false,
        message: `Target grade "${targetGrade}" is outside this institution's permitted range (${gradeRange}).`,
      });
    }

    const inquiry = await AdmissionInquiry.create({
      applicantName: String(applicantName).trim(),
      parentName: String(parentName).trim(),
      phone: String(phone).trim(),
      email: String(email || '').trim().toLowerCase(),
      targetGrade: String(targetGrade).trim(),
      source,
      followUpDate: String(followUpDate || '').trim(),
      counselingNotes: String(counselingNotes || '').trim(),
      status: 'NEW',
      handledBy: req.user?.name || 'Receptionist',
    });

    emitRealtimeEvent({
      event: 'admission_updated',
      roles: ['RECEPTIONIST', 'PRINCIPAL', 'INSTITUTION_ADMIN'],
      institutionId: inquiry.institutionId || req.tenantId || req.user?.institutionId,
      data: { action: 'INQUIRY_CREATED', inquiryId: inquiry._id },
    });

    res.status(201).json({ success: true, message: 'Walk-in inquiry recorded.', inquiry, data: inquiry });
  } catch (err) {
    next(err);
  }
};

exports.updateInquiryStatus = async (req, res, next) => {
  try {
    const { status, followUpDate, counselingNotes } = req.body;
    const inquiry = await AdmissionInquiry.findById(req.params.id);
    if (!inquiry) return res.status(404).json({ success: false, message: 'Inquiry not found.' });

    if (status && ['NEW', 'CONTACTED', 'CAMPUS_VISIT', 'CONVERTED', 'CLOSED'].includes(status)) {
      inquiry.status = status;
    }
    if (followUpDate !== undefined) inquiry.followUpDate = String(followUpDate).trim();
    if (counselingNotes !== undefined) inquiry.counselingNotes = String(counselingNotes).trim();

    await inquiry.save();

    emitRealtimeEvent({
      event: 'admission_updated',
      roles: ['RECEPTIONIST', 'PRINCIPAL', 'INSTITUTION_ADMIN'],
      institutionId: inquiry.institutionId || req.tenantId || req.user?.institutionId,
      data: { action: 'INQUIRY_UPDATED', inquiryId: inquiry._id, status: inquiry.status },
    });

    res.status(200).json({ success: true, message: 'Inquiry updated.', inquiry, data: inquiry });
  } catch (err) {
    next(err);
  }
};

exports.convertInquiryToAdmission = async (req, res, next) => {
  try {
    const inquiry = await AdmissionInquiry.findById(req.params.id);
    if (!inquiry) return res.status(404).json({ success: false, message: 'Inquiry not found.' });
    if (inquiry.convertedAdmissionId || inquiry.status === 'CONVERTED') {
      return res.status(409).json({ success: false, message: 'This inquiry has already been converted to an admission application.' });
    }

    const totalAdm = await Admission.countDocuments();
    const applicationId = `ADM-${new Date().getFullYear()}-${String(totalAdm + 101)}`;
    const admission = await Admission.create({
      applicationId,
      applicantName: inquiry.applicantName,
      applyingFor: inquiry.targetGrade,
      previousSchool: inquiry.counselingNotes || 'Walk-in Reception Lead',
      parentName: inquiry.parentName,
      parentEmail: inquiry.email || `${inquiry.phone.replace(/[^0-9]/g, '').slice(-8) || 'applicant'}@pending.local`,
      parentPhone: inquiry.phone,
      status: 'UNDER_REVIEW',
    });

    inquiry.status = 'CONVERTED';
    inquiry.convertedAdmissionId = admission._id;
    await inquiry.save();

    await logAudit({
      actor: req.user?.name || 'Receptionist',
      actorEmail: req.user?.email,
      actorRole: req.user?.role,
      action: 'CONVERT_INQUIRY_TO_ADMISSION',
      resource: `${inquiry.applicantName} -> ${applicationId}`,
      req,
    });

    emitRealtimeEvent({
      event: 'admission_updated',
      roles: ['RECEPTIONIST', 'PRINCIPAL', 'INSTITUTION_ADMIN'],
      institutionId: inquiry.institutionId || req.tenantId || req.user?.institutionId,
      data: { action: 'INQUIRY_CONVERTED', inquiryId: inquiry._id, admissionId: admission._id },
    });

    res.status(201).json({
      success: true,
      message: `Converted ${inquiry.applicantName} to Admission Application #${applicationId}.`,
      admission,
      inquiry,
    });
  } catch (err) {
    next(err);
  }
};
