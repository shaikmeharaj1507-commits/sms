const TeacherSubstitution = require('../models/TeacherSubstitution');
const LeaveRequest = require('../models/LeaveRequest');
const Timetable = require('../models/Timetable');
const Teacher = require('../models/Teacher');
const { logAudit } = require('../utils/auditLogger');
const { emitRealtimeEvent } = require('../utils/realtimeEvents');

const WEEK_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const resolveDayName = (dateStr) => {
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return 'Monday';
  return WEEK_DAYS[parsed.getDay()];
};

exports.getSubstitutionsOverview = async (req, res, next) => {
  try {
    const role = String(req.user?.role || '').toUpperCase();
    const userEmail = String(req.user?.email || '').toLowerCase().trim();
    const { date } = req.query;

    const filter = date ? { date: String(date).trim() } : {};
    if (role === 'TEACHER') {
      filter.$or = [{ substituteTeacherEmail: userEmail }, { absentTeacherEmail: userEmail }];
    }

    const [substitutions, teachers] = await Promise.all([
      TeacherSubstitution.find(filter).sort({ date: -1, period: 1 }).limit(100),
      Teacher.find({ status: 'Active' }).select('_id name email department assignedClasses').sort({ name: 1 }),
    ]);

    res.status(200).json({
      success: true,
      count: substitutions.length,
      substitutions,
      teachers,
    });
  } catch (err) {
    next(err);
  }
};

exports.getSubstitutionSuggestions = async (req, res, next) => {
  try {
    const targetDate = String(req.query?.date || new Date().toISOString().split('T')[0]).trim();
    const dayOfWeek = resolveDayName(targetDate);

    if (dayOfWeek === 'Sunday') {
      return res.status(200).json({
        success: true,
        date: targetDate,
        dayOfWeek,
        absentLeaves: [],
        uncoveredPeriods: [],
      });
    }

    const [approvedLeaves, dayTimetable, existingSubs, activeTeachers] = await Promise.all([
      LeaveRequest.find({
        role: 'TEACHER',
        status: 'APPROVED',
        fromDate: { $lte: targetDate },
        toDate: { $gte: targetDate },
      }).lean(),
      Timetable.find({ day: dayOfWeek }).sort({ periodNumber: 1, timeSlot: 1 }).lean(),
      TeacherSubstitution.find({ date: targetDate, status: { $ne: 'CANCELLED' } }).lean(),
      Teacher.find({ status: 'Active' }).select('_id name email department assignedClasses').sort({ name: 1 }).lean(),
    ]);

    const absentEmailSet = new Set(approvedLeaves.map((l) => String(l.applicantEmail || '').toLowerCase().trim()).filter(Boolean));
    const leaveByEmail = new Map();
    approvedLeaves.forEach((l) => {
      const em = String(l.applicantEmail || '').toLowerCase().trim();
      if (em) leaveByEmail.set(em, l);
    });

    const uncoveredPeriods = [];
    for (const slot of dayTimetable) {
      const slotTeacherEmail = String(slot.teacherEmail || '').toLowerCase().trim();
      if (!slotTeacherEmail || !absentEmailSet.has(slotTeacherEmail)) continue;

      const periodLabel = `Period ${slot.periodNumber || 1}`;
      const alreadyCovered = existingSubs.some(
        (s) =>
          s.absentTeacherEmail === slotTeacherEmail &&
          s.gradeClass === slot.gradeClass &&
          s.section === (slot.section || 'A') &&
          s.period === periodLabel
      );
      if (alreadyCovered) continue;

      // Find teachers free during this exact periodNumber / timeSlot
      const busyEmailsAtPeriod = new Set(
        dayTimetable
          .filter((t) => Number(t.periodNumber || 1) === Number(slot.periodNumber || 1) || t.timeSlot === slot.timeSlot)
          .map((t) => String(t.teacherEmail || '').toLowerCase().trim())
      );
      const alreadySubAtPeriod = new Set(
        existingSubs
          .filter((s) => s.period === periodLabel || s.timeSlot === slot.timeSlot)
          .map((s) => String(s.substituteTeacherEmail || '').toLowerCase().trim())
      );

      const candidates = activeTeachers.filter((t) => {
        const em = String(t.email || '').toLowerCase().trim();
        return em && !absentEmailSet.has(em) && !busyEmailsAtPeriod.has(em) && !alreadySubAtPeriod.has(em);
      });

      const leaveDoc = leaveByEmail.get(slotTeacherEmail);
      uncoveredPeriods.push({
        date: targetDate,
        dayOfWeek,
        period: periodLabel,
        timeSlot: slot.timeSlot,
        gradeClass: slot.gradeClass,
        section: slot.section || 'A',
        subject: slot.subject,
        leaveRequestId: leaveDoc?._id || null,
        absentTeacherName: slot.teacherName || leaveDoc?.applicantName || 'Faculty',
        absentTeacherEmail: slotTeacherEmail,
        freeTeachers: candidates,
      });
    }

    res.status(200).json({
      success: true,
      date: targetDate,
      dayOfWeek,
      absentLeaves: approvedLeaves,
      uncoveredPeriods,
    });
  } catch (err) {
    next(err);
  }
};

exports.assignSubstitution = async (req, res, next) => {
  try {
    const {
      date,
      dayOfWeek,
      period,
      timeSlot = '',
      gradeClass,
      section = 'A',
      subject,
      leaveRequestId = null,
      absentTeacherName,
      absentTeacherEmail,
      substituteTeacherId,
      notes = '',
    } = req.body;

    if (!date || !period || !gradeClass || !subject || !absentTeacherEmail || !substituteTeacherId) {
      return res.status(400).json({
        success: false,
        message: 'Date, period, class, subject, absent teacher email, and substitute teacher are required.',
      });
    }

    const subTeacher = await Teacher.findById(substituteTeacherId);
    if (!subTeacher) {
      return res.status(404).json({ success: false, message: 'Selected substitute teacher was not found.' });
    }

    const subEmail = String(subTeacher.email || '').toLowerCase().trim();
    const conflict = await TeacherSubstitution.findOne({
      date: String(date).trim(),
      period: String(period).trim(),
      substituteTeacherEmail: subEmail,
      status: { $ne: 'CANCELLED' },
    });
    if (conflict) {
      return res.status(409).json({
        success: false,
        message: `${subTeacher.name} is already covering ${conflict.gradeClass} (${conflict.subject}) during ${period} on ${date}.`,
      });
    }

    const record = await TeacherSubstitution.create({
      date: String(date).trim(),
      dayOfWeek: String(dayOfWeek || resolveDayName(date)).trim(),
      period: String(period).trim(),
      timeSlot: String(timeSlot || '').trim(),
      gradeClass: String(gradeClass).trim(),
      section: String(section || 'A').trim(),
      subject: String(subject).trim(),
      leaveRequestId: leaveRequestId || null,
      absentTeacherName: String(absentTeacherName || 'Faculty').trim(),
      absentTeacherEmail: String(absentTeacherEmail).toLowerCase().trim(),
      substituteTeacherId: subTeacher._id,
      substituteTeacherName: subTeacher.name,
      substituteTeacherEmail: subEmail,
      status: 'ASSIGNED',
      notes: String(notes || '').trim(),
      assignedBy: req.user?.name || 'Admin',
    });

    await logAudit({
      actor: req.user?.name || 'Admin',
      actorEmail: req.user?.email,
      actorRole: req.user?.role,
      action: 'ASSIGN_SUBSTITUTION',
      resource: `${record.gradeClass}-${record.section} ${record.subject} -> ${subTeacher.name} (${record.date})`,
      req,
    });

    emitRealtimeEvent({
      event: 'substitution_updated',
      roles: ['PRINCIPAL', 'INSTITUTION_ADMIN', 'STUDENT'],
      emails: [subEmail, record.absentTeacherEmail],
      data: { action: 'SUBSTITUTION_ASSIGNED', substitutionId: record._id, date: record.date },
    });

    res.status(201).json({
      success: true,
      message: `Assigned ${subTeacher.name} to cover ${record.gradeClass}-${record.section} (${record.subject}).`,
      substitution: record,
    });
  } catch (err) {
    next(err);
  }
};

exports.updateSubstitutionStatus = async (req, res, next) => {
  try {
    const { status, notes } = req.body;
    const record = await TeacherSubstitution.findById(req.params.id);
    if (!record) return res.status(404).json({ success: false, message: 'Substitution record not found.' });

    const role = String(req.user?.role || '').toUpperCase();
    const userEmail = String(req.user?.email || '').toLowerCase().trim();
    if (role === 'TEACHER' && record.substituteTeacherEmail !== userEmail) {
      return res.status(403).json({ success: false, message: 'Only the assigned substitute teacher can update this cover.' });
    }

    if (status && ['ASSIGNED', 'ACKNOWLEDGED', 'COMPLETED', 'CANCELLED'].includes(status)) {
      record.status = status;
    }
    if (notes !== undefined) record.notes = String(notes).trim();
    await record.save();

    emitRealtimeEvent({
      event: 'substitution_updated',
      roles: ['PRINCIPAL', 'INSTITUTION_ADMIN'],
      emails: [record.substituteTeacherEmail],
      data: { action: 'SUBSTITUTION_STATUS_UPDATED', substitutionId: record._id, status: record.status },
    });

    res.status(200).json({ success: true, message: `Substitution marked ${record.status}.`, substitution: record });
  } catch (err) {
    next(err);
  }
};
