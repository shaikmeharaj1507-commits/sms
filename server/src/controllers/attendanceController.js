const mongoose = require('mongoose');
const Attendance = require('../models/Attendance');
const Student = require('../models/Student');
const { logAudit } = require('../utils/auditLogger');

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

// Teacher or Admin marks attendance for a class
exports.markClassAttendance = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { date, gradeClass, section, records } = req.body;

    if (!date || !records || !Array.isArray(records)) {
      return res.status(400).json({ success: false, message: 'Date and student records array required' });
    }

    const markedBy = req.user ? `${req.user.name} (${req.user.role})` : 'Teacher';
    const savedRecords = [];

    for (const item of records) {
      const record = await Attendance.findOneAndUpdate(
        { studentEmail: item.studentEmail, date },
        {
          studentId: item.studentId,
          studentName: item.studentName,
          studentEmail: item.studentEmail,
          rollNo: item.rollNo || '',
          gradeClass: gradeClass || item.gradeClass || 'Grade 10',
          section: section || item.section || 'A',
          date,
          status: item.status || 'Present',
          markedBy,
          remarks: item.remarks || '',
          institutionId: req.user?.institutionId,
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
      savedRecords.push(record);

      // Re-calculate attendance percentage for the student
      const totalCount = await Attendance.countDocuments({ studentEmail: item.studentEmail });
      const presentCount = await Attendance.countDocuments({
        studentEmail: item.studentEmail,
        status: { $in: ['Present', 'Late'] },
      });

      const attendancePercent = totalCount > 0 ? Number(((presentCount / totalCount) * 100).toFixed(1)) : null;
      await Student.findOneAndUpdate(
        { email: item.studentEmail },
        { attendancePercent }
      ).catch(() => {});
    }

    await logAudit({
      actor: req.user?.name || 'Faculty',
      actorEmail: req.user?.email,
      actorRole: req.user?.role || 'TEACHER',
      action: 'MARK_ATTENDANCE',
      resource: `${gradeClass || 'Class'}-${section || 'A'} on ${date} (${savedRecords.length} students)`,
      req,
    });

    res.status(200).json({
      success: true,
      message: `Successfully saved ${savedRecords.length} attendance record(s)!`,
      count: savedRecords.length,
      records: savedRecords,
    });
  } catch (error) {
    next(error);
  }
};

// Get attendance for a class on a specific date (used by Teacher)
exports.getClassAttendance = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { date, gradeClass, section, studentEmail } = req.query;
    const query = {};

    if (date) query.date = date;
    if (gradeClass && gradeClass !== 'ALL') query.gradeClass = gradeClass;
    if (section && section !== 'ALL') query.section = section;
    if (studentEmail) query.studentEmail = studentEmail.toLowerCase().trim();

    const records = await Attendance.find(query).sort({ date: -1, rollNo: 1, studentName: 1 });
    res.status(200).json({ success: true, count: records.length, records });
  } catch (error) {
    next(error);
  }
};

// Get authenticated student's attendance records (for Student Dashboard)
exports.getMyAttendance = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const studentEmail = (req.user?.studentEmail || req.user?.email || '').toLowerCase().trim();
    let records = await Attendance.find({ studentEmail }).sort({ date: -1 });

    const Student = require('../models/Student');
    const student = await Student.findOne({ email: studentEmail });
    const studentName = student?.name || req.user?.name || 'Student';
    const studentClass = student?.gradeClass || 'Grade 10';
    const section = student?.section || 'A';
    const rollNo = student?.rollNo || '1041';

    const totalDays = records.length;
    const presentCount = records.filter(r => r.status === 'Present').length;
    const lateCount = records.filter(r => r.status === 'Late').length;
    const absentCount = records.filter(r => r.status === 'Absent').length;

    const percentage = totalDays > 0 ? Number((((presentCount + lateCount) / totalDays) * 100).toFixed(1)) : null;

    res.status(200).json({
      success: true,
      studentName,
      gradeClass: studentClass,
      section,
      totalDays,
      presentCount,
      lateCount,
      absentCount,
      percentage,
      records,
    });
  } catch (error) {
    next(error);
  }
};

