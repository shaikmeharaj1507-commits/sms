const mongoose = require('mongoose');
const Timetable = require('../models/Timetable');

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

    if (gradeClass && gradeClass !== 'ALL') query.gradeClass = gradeClass;
    if (section && section !== 'ALL') query.section = section;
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

    const { day, timeSlot, periodNumber, subject, gradeClass, section, room, teacherName } = req.body;

    if (!day || !timeSlot || !subject || !gradeClass) {
      return res.status(400).json({ success: false, message: 'Day, timeSlot, subject, and class are required' });
    }

    const assignedTeacher = teacherName || (req.user ? req.user.name : 'Faculty Member');

    const entry = await Timetable.create({
      day,
      timeSlot,
      periodNumber: periodNumber || 1,
      subject,
      gradeClass,
      section: section || 'A',
      room: room || 'Room 101',
      teacherName: assignedTeacher,
      teacherEmail: req.user?.email || '',
      institutionId: req.user?.institutionId,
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

exports.deleteTimetableEntry = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const entry = await Timetable.findByIdAndDelete(req.params.id);
    if (!entry) {
      return res.status(404).json({ success: false, message: 'Timetable entry not found' });
    }
    res.status(200).json({ success: true, message: 'Timetable entry deleted successfully' });
  } catch (error) {
    next(error);
  }
};

