const GatePassLog = require('../models/GatePassLog');
const LeaveRequest = require('../models/LeaveRequest');
const HostelOutpass = require('../models/HostelOutpass');
const CampusVisitor = require('../models/CampusVisitor');
const Student = require('../models/Student');
const { logAudit } = require('../utils/auditLogger');
const { emitRealtimeEvent } = require('../utils/realtimeEvents');

exports.getGateOverview = async (req, res, next) => {
  try {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [
      logs,
      approvedLeaves,
      approvedOutpasses,
      activeVisitors,
    ] = await Promise.all([
      GatePassLog.find().sort({ verifiedAt: -1 }).limit(50),
      LeaveRequest.find({ status: 'APPROVED' }).sort({ updatedAt: -1 }).limit(30),
      HostelOutpass.find({ status: { $in: ['APPROVED', 'OUT'] } }).sort({ updatedAt: -1 }).limit(30),
      CampusVisitor.find({ status: 'CHECKED_IN' }).sort({ checkInAt: -1 }).limit(30),
    ]);

    const todayLogs = logs.filter((l) => l.verifiedAt && new Date(l.verifiedAt) >= startOfToday);
    const verifiedExits = todayLogs.filter((l) => l.entryType === 'STUDENT_EXIT' && l.verificationStatus === 'VERIFIED').length;
    const verifiedReturns = todayLogs.filter((l) => l.entryType === 'STUDENT_RETURN' && l.verificationStatus === 'VERIFIED').length;
    const deniedAttempts = todayLogs.filter((l) => l.verificationStatus === 'DENIED').length;

    res.status(200).json({
      success: true,
      data: {
        stats: {
          verifiedExits,
          verifiedReturns,
          deniedAttempts,
          approvedLeavesReady: approvedLeaves.length,
          approvedOutpassesReady: approvedOutpasses.length,
          activeVisitors: activeVisitors.length,
        },
        logs,
        approvedLeaves,
        approvedOutpasses,
        activeVisitors,
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.verifyGateQuery = async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q) {
      return res.status(400).json({ success: false, message: 'Enter a Leave ID, Roll No, Student Name, or Visitor Badge.' });
    }
    const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

    const [leaves, outpasses, visitors, students] = await Promise.all([
      LeaveRequest.find({
        $or: [{ leaveId: regex }, { applicantName: regex }, { applicantEmail: regex }, { rollNo: regex }],
      })
        .sort({ createdAt: -1 })
        .limit(8),
      HostelOutpass.find({
        $or: [{ studentName: regex }, { rollNo: regex }, { roomNo: regex }],
      })
        .sort({ createdAt: -1 })
        .limit(8),
      CampusVisitor.find({
        $or: [{ badgeNumber: regex }, { visitorName: regex }, { phone: regex }],
      })
        .sort({ checkInAt: -1 })
        .limit(8),
      Student.find({
        $or: [{ studentId: regex }, { rollNo: regex }, { name: regex }],
      })
        .select('_id studentId name rollNo gradeClass section email parentEmail studentType')
        .limit(5),
    ]);

    res.status(200).json({
      success: true,
      query: q,
      matches: {
        leaves,
        outpasses,
        visitors,
        students,
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.recordGateLog = async (req, res, next) => {
  try {
    const {
      entryType = 'STUDENT_EXIT',
      referenceCode = '',
      referenceModel = '',
      referenceId = null,
      personName,
      gradeOrRole = '',
      verificationStatus = 'VERIFIED',
      notes = '',
      studentEmail = '',
    } = req.body;

    if (!personName) {
      return res.status(400).json({ success: false, message: 'Person name is required to record a gate log.' });
    }

    const logEntry = await GatePassLog.create({
      entryType: ['STUDENT_EXIT', 'STUDENT_RETURN', 'VISITOR_GATE', 'VEHICLE_GATE'].includes(entryType)
        ? entryType
        : 'STUDENT_EXIT',
      referenceCode: String(referenceCode).trim(),
      referenceModel: String(referenceModel).trim(),
      referenceId: referenceId || null,
      personName: String(personName).trim(),
      gradeOrRole: String(gradeOrRole).trim(),
      verificationStatus: ['VERIFIED', 'DENIED'].includes(verificationStatus) ? verificationStatus : 'VERIFIED',
      notes: String(notes).trim(),
      verifiedAt: new Date(),
      verifiedBy: req.user?.name || 'Security Officer',
    });

    if (referenceModel === 'HostelOutpass' && referenceId && verificationStatus === 'VERIFIED') {
      const outpass = await HostelOutpass.findById(referenceId).catch(() => null);
      if (outpass) {
        if (entryType === 'STUDENT_EXIT' && outpass.status === 'APPROVED') {
          outpass.status = 'OUT';
          outpass.outTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          await outpass.save();
        } else if (entryType === 'STUDENT_RETURN' && outpass.status === 'OUT') {
          outpass.status = 'RETURNED';
          outpass.actualReturnTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          await outpass.save();
        }
      }
    }

    const notifyEmails = [];
    if (studentEmail) {
      notifyEmails.push(studentEmail);
      const stu = await Student.findOne({ email: String(studentEmail).toLowerCase().trim() }).select('parentEmail').lean();
      if (stu?.parentEmail) notifyEmails.push(stu.parentEmail);
    }

    await logAudit({
      actor: req.user?.name || 'Security Officer',
      actorEmail: req.user?.email,
      actorRole: req.user?.role,
      action: `GATE_${logEntry.entryType}_${logEntry.verificationStatus}`,
      resource: `${logEntry.personName} (${logEntry.referenceCode || 'Manual'})`,
      req,
    });

    emitRealtimeEvent({
      event: 'gate_updated',
      roles: ['SECURITY', 'PRINCIPAL', 'INSTITUTION_ADMIN', 'WARDEN'],
      emails: notifyEmails.filter(Boolean),
      data: {
        action: logEntry.entryType,
        status: logEntry.verificationStatus,
        personName: logEntry.personName,
      },
    });

    res.status(201).json({
      success: true,
      message: `Gate ${logEntry.entryType.replace('_', ' ').toLowerCase()} recorded (${logEntry.verificationStatus}).`,
      log: logEntry,
      data: logEntry,
    });
  } catch (err) {
    next(err);
  }
};
