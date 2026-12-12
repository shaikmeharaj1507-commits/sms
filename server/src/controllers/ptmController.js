const PtmSession = require('../models/PtmSession');
const PtmSlot = require('../models/PtmSlot');
const Teacher = require('../models/Teacher');
const Institution = require('../models/Institution');
const InstitutionSetting = require('../models/InstitutionSetting');
const { isGradeWithinRange, normalizeGradeRange } = require('../utils/gradeScope');
const { resolveStudentForUser } = require('../utils/resolveStudentForUser');
const { logAudit } = require('../utils/auditLogger');
const { emitRealtimeEvent } = require('../utils/realtimeEvents');

const toMinutes = (timeStr) => {
  const m = String(timeStr || '').trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
};

const formatHHMM = (mins) => {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

exports.getPtmOverview = async (req, res, next) => {
  try {
    const role = String(req.user?.role || '').toUpperCase();
    const userEmail = String(req.user?.email || '').toLowerCase().trim();

    if (role === 'PARENT') {
      const { student, awaitingApproval } = await resolveStudentForUser(req.user);
      if (!student || awaitingApproval) {
        return res.status(200).json({
          success: true,
          awaitingApproval: Boolean(awaitingApproval),
          sessions: [],
          slots: [],
          teachers: [],
          student: null,
        });
      }

      const [sessions, allSlots] = await Promise.all([
        PtmSession.find({ status: 'OPEN' }).sort({ date: 1, createdAt: -1 }).limit(20),
        PtmSlot.find({
          $or: [
            { status: 'AVAILABLE', gradeClass: { $in: ['All', student.gradeClass || 'All'] } },
            { parentEmail: userEmail },
            { studentId: student._id },
          ],
        }).sort({ date: 1, startTime: 1 }).limit(120),
      ]);

      return res.status(200).json({
        success: true,
        awaitingApproval: false,
        student,
        sessions,
        slots: allSlots,
        teachers: [],
      });
    }

    const slotFilter = role === 'TEACHER' ? { teacherEmail: userEmail } : {};
    const [sessions, slots, teachers] = await Promise.all([
      PtmSession.find().sort({ date: -1, createdAt: -1 }).limit(30),
      PtmSlot.find(slotFilter).sort({ date: 1, startTime: 1 }).limit(200),
      Teacher.find({ status: 'Active' }).select('_id name email department assignedClasses').sort({ name: 1 }),
    ]);

    res.status(200).json({
      success: true,
      sessions,
      slots,
      teachers,
    });
  } catch (err) {
    next(err);
  }
};

exports.createSessionAndSlots = async (req, res, next) => {
  try {
    const {
      title,
      date,
      mode = 'IN_PERSON',
      gradeClass = 'All',
      section = 'All',
      slotDurationMinutes = 15,
      startTime = '09:00',
      endTime = '12:00',
      venueOrLink = 'Campus Main Hall',
      teacherId,
    } = req.body;

    if (!title || !date || !startTime || !endTime) {
      return res.status(400).json({ success: false, message: 'Session title, date, start time, and end time are required.' });
    }

    if (gradeClass && gradeClass !== 'All') {
      const inst = req.institution || (req.tenantId ? await Institution.findById(req.tenantId).lean() : null);
      const setting = !inst?.gradeRange ? await InstitutionSetting.findOne().select('gradeRange').lean().catch(() => null) : null;
      const range = normalizeGradeRange(inst?.gradeRange || setting?.gradeRange);
      if (!isGradeWithinRange(gradeClass, range)) {
        return res.status(400).json({
          success: false,
          message: `Class "${gradeClass}" is outside your institution grade range (${range}).`,
        });
      }
    }

    const startM = toMinutes(startTime);
    const endM = toMinutes(endTime);
    const step = Math.max(5, Math.min(60, Number(slotDurationMinutes) || 15));
    if (startM === null || endM === null || endM <= startM) {
      return res.status(400).json({ success: false, message: 'Provide valid HH:MM start and end times (end after start).' });
    }

    let teacherDoc = null;
    if (teacherId) {
      teacherDoc = await Teacher.findById(teacherId);
    } else if (String(req.user?.role || '').toUpperCase() === 'TEACHER') {
      teacherDoc = await Teacher.findOne({ email: String(req.user.email || '').toLowerCase().trim() });
    }

    const teacherName = teacherDoc?.name || req.user?.name || 'Faculty';
    const teacherEmail = String(teacherDoc?.email || req.user?.email || '').toLowerCase().trim();
    if (!teacherEmail) {
      return res.status(400).json({ success: false, message: 'Please select a teacher for the PTM slots.' });
    }

    const session = await PtmSession.create({
      title: String(title).trim(),
      date: String(date).trim(),
      mode,
      gradeClass: String(gradeClass || 'All').trim(),
      section: String(section || 'All').trim(),
      slotDurationMinutes: step,
      venueOrLink: String(venueOrLink || 'Campus Main Hall').trim(),
      createdByName: req.user?.name || 'Admin',
      createdByEmail: String(req.user?.email || '').toLowerCase().trim(),
    });

    const slotsToInsert = [];
    for (let t = startM; t + step <= endM; t += step) {
      slotsToInsert.push({
        sessionId: session._id,
        teacherId: teacherDoc?._id || null,
        teacherName,
        teacherEmail,
        date: session.date,
        startTime: formatHHMM(t),
        endTime: formatHHMM(t + step),
        mode: session.mode,
        venueOrLink: session.venueOrLink,
        gradeClass: session.gradeClass,
        section: session.section,
        status: 'AVAILABLE',
      });
    }

    if (slotsToInsert.length === 0) {
      return res.status(400).json({ success: false, message: 'Time window is smaller than the slot duration.' });
    }

    const createdSlots = await PtmSlot.insertMany(slotsToInsert);

    await logAudit({
      actor: req.user?.name || 'Staff',
      actorEmail: req.user?.email,
      actorRole: req.user?.role,
      action: 'CREATE_PTM_SESSION',
      resource: `${session.title} (${createdSlots.length} slots for ${teacherName})`,
      req,
    });

    emitRealtimeEvent({
      event: 'ptm_updated',
      roles: ['TEACHER', 'PRINCIPAL', 'INSTITUTION_ADMIN', 'RECEPTIONIST', 'PARENT'],
      data: { action: 'SESSION_CREATED', sessionId: session._id, count: createdSlots.length },
    });

    res.status(201).json({
      success: true,
      message: `Published PTM session "${session.title}" with ${createdSlots.length} bookable slots.`,
      session,
      slots: createdSlots,
    });
  } catch (err) {
    next(err);
  }
};

exports.bookPtmSlot = async (req, res, next) => {
  try {
    const { student, awaitingApproval } = await resolveStudentForUser(req.user);
    if (!student || awaitingApproval) {
      return res.status(403).json({
        success: false,
        message: 'Your parent account must be approved and linked to a student before booking a PTM slot.',
      });
    }

    const agendaNotes = String(req.body?.agendaNotes || '').trim();
    const slot = await PtmSlot.findOneAndUpdate(
      { _id: req.params.id, status: 'AVAILABLE' },
      {
        $set: {
          status: 'BOOKED',
          studentId: student._id,
          studentName: student.name,
          parentUserId: req.user._id,
          parentName: req.user.name,
          parentEmail: String(req.user.email || '').toLowerCase().trim(),
          agendaNotes,
          bookedAt: new Date(),
        },
      },
      { new: true }
    );

    if (!slot) {
      return res.status(409).json({
        success: false,
        message: 'This time slot was just booked or is no longer available. Please choose another slot.',
      });
    }

    emitRealtimeEvent({
      event: 'ptm_updated',
      roles: ['TEACHER', 'PRINCIPAL', 'INSTITUTION_ADMIN', 'RECEPTIONIST'],
      emails: [slot.teacherEmail, slot.parentEmail].filter(Boolean),
      data: { action: 'SLOT_BOOKED', slotId: slot._id, date: slot.date, startTime: slot.startTime },
    });

    res.status(200).json({
      success: true,
      message: `Booked PTM slot on ${slot.date} at ${slot.startTime} with ${slot.teacherName}.`,
      slot,
    });
  } catch (err) {
    next(err);
  }
};

exports.completePtmSlot = async (req, res, next) => {
  try {
    const { meetingOutcomeNotes = '' } = req.body;
    const slot = await PtmSlot.findById(req.params.id);
    if (!slot) return res.status(404).json({ success: false, message: 'PTM slot not found.' });

    const role = String(req.user?.role || '').toUpperCase();
    if (role === 'TEACHER' && slot.teacherEmail !== String(req.user?.email || '').toLowerCase().trim()) {
      return res.status(403).json({ success: false, message: 'Teachers can only complete their own PTM slots.' });
    }

    slot.status = 'COMPLETED';
    slot.meetingOutcomeNotes = String(meetingOutcomeNotes || '').trim();
    slot.completedAt = new Date();
    await slot.save();

    emitRealtimeEvent({
      event: 'ptm_updated',
      roles: ['PRINCIPAL', 'INSTITUTION_ADMIN', 'RECEPTIONIST'],
      emails: [slot.teacherEmail, slot.parentEmail].filter(Boolean),
      data: { action: 'SLOT_COMPLETED', slotId: slot._id },
    });

    res.status(200).json({ success: true, message: 'PTM meeting outcome recorded.', slot });
  } catch (err) {
    next(err);
  }
};

exports.cancelPtmSlot = async (req, res, next) => {
  try {
    const slot = await PtmSlot.findById(req.params.id);
    if (!slot) return res.status(404).json({ success: false, message: 'PTM slot not found.' });

    const role = String(req.user?.role || '').toUpperCase();
    const userEmail = String(req.user?.email || '').toLowerCase().trim();

    if (role === 'PARENT') {
      if (slot.parentEmail !== userEmail) {
        return res.status(403).json({ success: false, message: 'You can only cancel your own PTM booking.' });
      }
      const prevTeacher = slot.teacherEmail;
      slot.status = 'AVAILABLE';
      slot.studentId = null;
      slot.studentName = '';
      slot.parentUserId = null;
      slot.parentName = '';
      slot.parentEmail = '';
      slot.agendaNotes = '';
      slot.bookedAt = null;
      await slot.save();

      emitRealtimeEvent({
        event: 'ptm_updated',
        roles: ['PRINCIPAL', 'INSTITUTION_ADMIN', 'RECEPTIONIST'],
        emails: [prevTeacher, userEmail].filter(Boolean),
        data: { action: 'SLOT_RELEASED', slotId: slot._id },
      });

      return res.status(200).json({ success: true, message: 'PTM booking cancelled and slot released.', slot });
    }

    if (role === 'TEACHER' && slot.teacherEmail !== userEmail) {
      return res.status(403).json({ success: false, message: 'Teachers can only cancel their own PTM slots.' });
    }

    const affectedParent = slot.parentEmail;
    slot.status = 'CANCELLED';
    await slot.save();

    emitRealtimeEvent({
      event: 'ptm_updated',
      roles: ['PRINCIPAL', 'INSTITUTION_ADMIN', 'RECEPTIONIST'],
      emails: [slot.teacherEmail, affectedParent].filter(Boolean),
      data: { action: 'SLOT_CANCELLED', slotId: slot._id },
    });

    res.status(200).json({ success: true, message: 'PTM slot cancelled.', slot });
  } catch (err) {
    next(err);
  }
};
