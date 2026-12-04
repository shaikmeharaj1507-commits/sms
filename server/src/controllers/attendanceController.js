const mongoose = require('mongoose');
const Attendance = require('../models/Attendance');
const Student = require('../models/Student');
const TeacherAllocation = require('../models/TeacherAllocation');
const { resolveStudentForUser } = require('../utils/resolveStudentForUser');
const { logAudit } = require('../utils/auditLogger');
const { emitRealtimeEvent } = require('../utils/realtimeEvents');

const ADMIN_ROLES = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'];

const teacherOwnsClass = async (req, gradeClass, section) => {
  if (req.user?.role !== 'TEACHER') return true;
  if (!gradeClass || !section) return false;
  return Boolean(await TeacherAllocation.exists({
    teacherEmail: String(req.user.email || '').toLowerCase().trim(),
    className: gradeClass,
    section,
    status: 'Active',
  }));
};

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

    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || '')) || !records || !Array.isArray(records) || records.length === 0) {
      return res.status(400).json({ success: false, message: 'A valid date and at least one student record are required.' });
    }
    if (!await teacherOwnsClass(req, gradeClass, section)) {
      return res.status(403).json({ success: false, message: 'You are not assigned to mark attendance for this class and section.' });
    }
    const emails = [...new Set(records.map((item) => String(item.studentEmail || '').toLowerCase().trim()).filter(Boolean))];
    if (emails.length !== records.length || records.some((item) => !['Present', 'Absent', 'Late'].includes(item.status || 'Present'))) {
      return res.status(400).json({ success: false, message: 'Each student must have a unique email and a valid attendance status.' });
    }
    const enrolledStudents = await Student.find({ email: { $in: emails }, gradeClass: gradeClass || '', section: section || '' }).select('email');
    const enrolledEmails = new Set(enrolledStudents.map((student) => String(student.email || '').toLowerCase().trim()));
    if (enrolledEmails.size !== emails.length) {
      return res.status(400).json({ success: false, message: 'Attendance records must match enrolled students in the selected class and section.' });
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
          gradeClass: gradeClass || item.gradeClass || '',
          section: section || item.section || '',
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

    emitRealtimeEvent({
      event: 'attendance_updated',
      roles: ['ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'SUPER_ADMIN', 'TEACHER', 'STUDENT', 'PARENT'],
      data: { date, gradeClass, section },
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
    if (!await teacherOwnsClass(req, gradeClass, section)) {
      return res.status(403).json({ success: false, message: 'You may only view attendance for your assigned classes.' });
    }
    if (!ADMIN_ROLES.includes(req.user?.role) && req.user?.role !== 'TEACHER') {
      return res.status(403).json({ success: false, message: 'You are not authorized to view class attendance.' });
    }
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

// Get date-by-date summary of all completed daily attendance sessions
exports.getAttendanceDatesSummary = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { gradeClass, section } = req.query;
    if (!ADMIN_ROLES.includes(req.user?.role) && req.user?.role !== 'TEACHER') {
      return res.status(403).json({ success: false, message: 'You are not authorized to view attendance summaries.' });
    }
    const query = {};
    if (gradeClass && gradeClass !== 'ALL') query.gradeClass = gradeClass;
    if (section && section !== 'ALL') query.section = section;
    if (req.user?.role === 'TEACHER') {
      const allocations = await TeacherAllocation.find({
        teacherEmail: String(req.user.email || '').toLowerCase().trim(),
        status: 'Active',
        ...(gradeClass && gradeClass !== 'ALL' ? { className: gradeClass } : {}),
        ...(section && section !== 'ALL' ? { section } : {}),
      }).select('className section');
      if (!allocations.length) return res.status(200).json({ success: true, count: 0, sessions: [] });
      query.$or = allocations.map((allocation) => ({ gradeClass: allocation.className, section: allocation.section }));
    }

    const allRecords = await Attendance.find(query).sort({ date: -1, rollNo: 1, studentName: 1 }).lean();

    const groupsMap = new Map();
    for (const r of allRecords) {
      const key = `${r.date}__${r.gradeClass || 'General'}__${r.section || 'A'}`;
      if (!groupsMap.has(key)) {
        groupsMap.set(key, {
          id: key,
          date: r.date,
          gradeClass: r.gradeClass || 'General',
          section: r.section || 'A',
          markedBy: r.markedBy || 'Faculty',
          totalStudents: 0,
          presentCount: 0,
          absentCount: 0,
          lateCount: 0,
          halfDayCount: 0,
          attendanceRate: 0,
          lastUpdatedAt: r.updatedAt || r.createdAt,
          records: [],
        });
      }
      const g = groupsMap.get(key);
      g.totalStudents += 1;
      if (r.status === 'Present') g.presentCount += 1;
      else if (r.status === 'Absent') g.absentCount += 1;
      else if (r.status === 'Late') g.lateCount += 1;
      else if (r.status === 'Half Day') g.halfDayCount += 1;
      g.records.push({
        _id: r._id,
        studentId: r.studentId,
        studentName: r.studentName,
        studentEmail: r.studentEmail,
        rollNo: r.rollNo,
        status: r.status,
        remarks: r.remarks || '',
      });
    }

    const dailySessions = Array.from(groupsMap.values())
      .map((g) => ({
        ...g,
        attendanceRate:
          g.totalStudents > 0
            ? Number((((g.presentCount + g.lateCount) / g.totalStudents) * 100).toFixed(1))
            : 0,
      }))
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));

    res.status(200).json({
      success: true,
      count: dailySessions.length,
      sessions: dailySessions,
    });
  } catch (error) {
    next(error);
  }
};

// Get authenticated student's or approved parent's linked child's attendance records
exports.getMyAttendance = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { student, awaitingApproval } = await resolveStudentForUser(req.user);
    if (req.user?.role === 'PARENT' && (awaitingApproval || !student)) {
      return res.status(200).json({
        success: true,
        awaitingApproval: true,
        studentName: req.user?.name || 'Parent',
        gradeClass: '',
        section: '',
        totalDays: 0,
        presentCount: 0,
        lateCount: 0,
        absentCount: 0,
        percentage: null,
        records: [],
      });
    }

    const studentEmail = (student?.email || req.user?.email || '').toLowerCase().trim();
    const attConditions = [{ studentEmail }];
    if (student?.rollNo) attConditions.push({ rollNo: student.rollNo });
    if (student?.studentId) attConditions.push({ studentId: student.studentId });

    const records = await Attendance.find({ $or: attConditions }).sort({ date: -1 });

    const studentName = student?.name || req.user?.name || 'Student';
    const studentClass = student?.gradeClass || '';
    const section = student?.section || '';

    const totalDays = records.length;
    const presentCount = records.filter(r => r.status === 'Present').length;
    const lateCount = records.filter(r => r.status === 'Late').length;
    const absentCount = records.filter(r => r.status === 'Absent').length;

    const percentage = totalDays > 0 ? Number((((presentCount + lateCount) / totalDays) * 100).toFixed(1)) : null;

    res.status(200).json({
      success: true,
      awaitingApproval: false,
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

