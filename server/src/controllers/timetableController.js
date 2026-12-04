const mongoose = require('mongoose');
const Timetable = require('../models/Timetable');
const { resolveStudentForUser } = require('../utils/resolveStudentForUser');
const { emitRealtimeEvent } = require('../utils/realtimeEvents');

const checkDbConnection = (res) => {
  if (mongoose.connection.readyState !== 1) {
    res.status(503).json({
      success: false,
      message: 'Database is currently disconnected.',
    });
    return false;
  }
  return true;
};

exports.getTimetable = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { gradeClass, section, day } = req.query;
    const query = {};

    if (['STUDENT', 'PARENT'].includes(req.user?.role)) {
      const { student, awaitingApproval } = await resolveStudentForUser(req.user);
      if (!student || (req.user.role === 'PARENT' && awaitingApproval) || !student.gradeClass) {
        return res.status(200).json({ success: true, count: 0, timetable: [] });
      }
      query.gradeClass = student.gradeClass;
      if (student.section) query.section = { $in: [student.section, ''] };
    }

    if (!['STUDENT', 'PARENT'].includes(req.user?.role)) {
      if (gradeClass && gradeClass !== 'ALL') query.gradeClass = gradeClass;
      if (section && section !== 'ALL') query.section = section;
    }
    if (day && day !== 'ALL') query.day = day;

    const timetable = await Timetable.find(query).sort({ day: 1, periodNumber: 1 });
    res.status(200).json({ success: true, count: timetable.length, timetable });
  } catch (error) {
    next(error);
  }
};

exports.createTimetableEntry = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { day, timeSlot, periodNumber, subject, gradeClass, section, room, teacherName, teacherEmail } = req.body;

    if (!day || !timeSlot || !subject || !gradeClass) {
      return res.status(400).json({ success: false, message: 'Day, timeSlot, subject, and class are required' });
    }

    if (/^(grade|class)\s*-?\s*11\b|^11$/i.test(String(gradeClass).trim())) {
      return res.status(400).json({ success: false, message: 'Class 11 is not available in institutional curriculum' });
    }

    const assignedTeacher = teacherName || (req.user ? req.user.name : 'Faculty Member');

    const entry = await Timetable.create({
      day,
      timeSlot,
      periodNumber: periodNumber || 1,
      subject,
      gradeClass,
      section: section || '',
      room: room || '',
      teacherName: assignedTeacher,
      teacherEmail: teacherEmail || req.user?.email || '',
      institutionId: req.user?.institutionId,
    });

    emitRealtimeEvent({
      event: 'timetable_updated',
      roles: ['*'],
      data: { action: 'CREATE', entryId: entry._id, gradeClass: entry.gradeClass, section: entry.section },
    });

    res.status(201).json({
      success: true,
      message: 'Timetable period successfully saved!',
      entry,
    });
  } catch (error) {
    next(error);
  }
};

exports.updateTimetableEntry = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const entry = await Timetable.findById(req.params.id);
    if (!entry) {
      return res.status(404).json({ success: false, message: 'Timetable entry not found' });
    }

    const { day, timeSlot, periodNumber, subject, gradeClass, section, room, teacherName, teacherEmail } = req.body;

    if (gradeClass && /^(grade|class)\s*-?\s*11\b|^11$/i.test(String(gradeClass).trim())) {
      return res.status(400).json({ success: false, message: 'Class 11 is not available in institutional curriculum' });
    }

    if (day !== undefined) entry.day = day;
    if (timeSlot !== undefined) entry.timeSlot = timeSlot;
    if (periodNumber !== undefined) entry.periodNumber = Number(periodNumber) || 1;
    if (subject !== undefined) entry.subject = subject;
    if (gradeClass !== undefined) entry.gradeClass = gradeClass;
    if (section !== undefined) entry.section = section;
    if (room !== undefined) entry.room = room;
    if (teacherName !== undefined) entry.teacherName = teacherName || 'Faculty Member';
    if (teacherEmail !== undefined) entry.teacherEmail = teacherEmail;

    await entry.save();

    emitRealtimeEvent({
      event: 'timetable_updated',
      roles: ['*'],
      data: { action: 'UPDATE', entryId: entry._id, gradeClass: entry.gradeClass, section: entry.section },
    });

    res.status(200).json({
      success: true,
      message: 'Timetable entry updated successfully!',
      entry,
    });
  } catch (error) {
    next(error);
  }
};

exports.deleteTimetableEntry = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const entry = await Timetable.findByIdAndDelete(req.params.id);
    if (!entry) {
      return res.status(404).json({ success: false, message: 'Timetable entry not found' });
    }
    emitRealtimeEvent({
      event: 'timetable_updated',
      roles: ['*'],
      data: { action: 'DELETE', entryId: req.params.id },
    });
    res.status(200).json({ success: true, message: 'Timetable entry deleted successfully' });
  } catch (error) {
    next(error);
  }
};

