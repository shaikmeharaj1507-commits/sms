const mongoose = require('mongoose');
const Student = require('../models/Student');
const User = require('../models/User');

const checkDbConnection = (res) => {
  if (mongoose.connection.readyState !== 1) {
    res.status(503).json({
      success: false,
      message: 'Database is currently disconnected. Please check database connection.',
    });
    return false;
  }
  return true;
};

exports.getStudents = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { search, grade, section } = req.query;
    const query = {};

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { studentId: { $regex: search, $options: 'i' } },
        { rollNo: { $regex: search, $options: 'i' } },
      ];
    }

    if (grade && grade !== 'ALL') {
      const cleanGrade = grade.replace(/-[A-Z]$/i, '').trim();
      query.gradeClass = { $regex: cleanGrade, $options: 'i' };
    }

    if (section && section !== 'ALL') {
      const cleanSection = section.replace(/^Section\s+/i, '').trim();
      query.section = { $regex: `^${cleanSection}$`, $options: 'i' };
    }

    const students = await Student.find(query).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: students.length,
      students,
    });
  } catch (error) {
    next(error);
  }
};

// Get the authenticated student's profile
exports.getMyProfile = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const userEmail = (req.user?.studentEmail || req.user?.email || '').toLowerCase().trim();
    let student = await Student.findOne({
      $or: [
        { email: userEmail },
        { email: { $regex: new RegExp(`^${userEmail.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&')}$`, 'i') } }
      ]
    });

    // If parent and not found by direct email, check by parentName or linked student
    if (!student && req.user?.role === 'PARENT') {
      student = await Student.findOne({ parentName: req.user.name }) || await Student.findOne();
    }

    if (!student) {
      // Auto-create initial profile for the student if missing
      const count = await Student.countDocuments();
      const uniqueSuffix = Date.now().toString().slice(-4);
      student = await Student.create({
        studentId: `STU-${1001 + count}-${uniqueSuffix}`,
        name: req.user.name,
        email: userEmail,
        phone: req.user.phone || '',
        gradeClass: 'Grade 10',
        section: 'A',
        rollNo: `${1040 + count}`,
        parentName: req.user.role === 'PARENT' ? req.user.name : 'Not specified',
        address: '',
        studentType: 'Day Scholar',
        busRoute: 'Route 4 — City Center to Main Campus',
        busNumber: 'DL-01-AB-1042',
        busStop: '',
        hostelBlock: 'Tagore Boys Hostel (Block A)',
        hostelRoom: 'Room 204',
        attendancePercent: 100,
        status: 'Active',
        institutionId: req.user.institutionId,
      });
    }

    res.status(200).json({ success: true, student });
  } catch (error) {
    next(error);
  }
};

// Update the authenticated student's profile directly
exports.updateMyProfile = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const userEmail = (req.user?.studentEmail || req.user?.email || '').toLowerCase().trim();
    const {
      name,
      phone,
      gradeClass,
      section,
      rollNo,
      parentName,
      address,
      studentType,
      busRoute,
      busNumber,
      busStop,
      hostelBlock,
      hostelRoom,
    } = req.body;

    let student = await Student.findOne({
      $or: [
        { email: userEmail },
        { email: { $regex: new RegExp(`^${userEmail.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&')}$`, 'i') } }
      ]
    });

    if (!student && req.user?.role === 'PARENT') {
      student = await Student.findOne({ parentName: req.user.name }) || await Student.findOne();
    }

    if (!student) {
      const count = await Student.countDocuments();
      const uniqueSuffix = Date.now().toString().slice(-4);
      student = await Student.create({
        studentId: `STU-${1001 + count}-${uniqueSuffix}`,
        name: name || req.user.name,
        email: userEmail,
        phone: phone || req.user.phone || '',
        gradeClass: gradeClass || 'Grade 10',
        section: section || 'A',
        rollNo: rollNo || `${1040 + count}`,
        parentName: parentName || (req.user.role === 'PARENT' ? req.user.name : 'Not specified'),
        address: address || '',
        studentType: studentType || 'Day Scholar',
        busRoute: busRoute || 'Route 4 — City Center to Main Campus',
        busNumber: busNumber || 'DL-01-AB-1042',
        busStop: busStop || address || '',
        hostelBlock: hostelBlock || 'Tagore Boys Hostel (Block A)',
        hostelRoom: hostelRoom || 'Room 204',
        attendancePercent: 100,
        status: 'Active',
        institutionId: req.user.institutionId,
      });
    } else {
      if (name) student.name = name;
      if (phone !== undefined) student.phone = phone;
      if (gradeClass) student.gradeClass = gradeClass;
      if (section) student.section = section;
      if (rollNo) student.rollNo = rollNo;
      if (parentName !== undefined) student.parentName = parentName;
      if (address !== undefined) student.address = address;
      if (studentType) student.studentType = studentType;
      if (busRoute !== undefined) student.busRoute = busRoute;
      if (busNumber !== undefined) student.busNumber = busNumber;
      if (busStop !== undefined) student.busStop = busStop;
      if (hostelBlock !== undefined) student.hostelBlock = hostelBlock;
      if (hostelRoom !== undefined) student.hostelRoom = hostelRoom;

      await student.save();
    }

    // Also update User document name & phone
    if (name || phone) {
      await User.updateMany(
        { email: { $regex: new RegExp(`^${userEmail.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&')}$`, 'i') } },
        {
          ...(name ? { name } : {}),
          ...(phone ? { phone } : {}),
        }
      ).catch(() => {});
    }

    res.status(200).json({
      success: true,
      message: 'Student profile successfully saved!',
      student,
    });
  } catch (error) {
    next(error);
  }
};

exports.updateStudentById = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const query = mongoose.Types.ObjectId.isValid(req.params.id)
      ? { $or: [{ _id: req.params.id }, { studentId: req.params.id }] }
      : { studentId: req.params.id };

    let student = await Student.findOne(query);
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student record not found.' });
    }

    const {
      name,
      email,
      phone,
      gradeClass,
      section,
      rollNo,
      parentName,
      address,
      studentType,
      busRoute,
      busNumber,
      busStop,
      hostelBlock,
      hostelRoom,
      status,
      attendancePercent,
    } = req.body;

    if (name) student.name = name;
    if (email) student.email = email.toLowerCase().trim();
    if (phone !== undefined) student.phone = phone;
    if (gradeClass) student.gradeClass = gradeClass;
    if (section) student.section = section;
    if (rollNo) student.rollNo = rollNo;
    if (parentName !== undefined) student.parentName = parentName;
    if (address !== undefined) student.address = address;
    if (studentType) student.studentType = studentType;
    if (busRoute !== undefined) student.busRoute = busRoute;
    if (busNumber !== undefined) student.busNumber = busNumber;
    if (busStop !== undefined) student.busStop = busStop;
    if (hostelBlock !== undefined) student.hostelBlock = hostelBlock;
    if (hostelRoom !== undefined) student.hostelRoom = hostelRoom;
    if (status) student.status = status;
    if (attendancePercent !== undefined) student.attendancePercent = attendancePercent;

    await student.save();

    if (name || phone || email) {
      await User.updateMany(
        { email: student.email },
        {
          ...(name ? { name } : {}),
          ...(phone ? { phone } : {}),
          ...(email ? { email: student.email } : {}),
        }
      ).catch(() => {});
    }

    res.status(200).json({
      success: true,
      message: 'Student record updated successfully!',
      student,
    });
  } catch (error) {
    next(error);
  }
};

exports.getStudentById = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const query = mongoose.Types.ObjectId.isValid(req.params.id)
      ? { $or: [{ _id: req.params.id }, { studentId: req.params.id }] }
      : { studentId: req.params.id };

    const student = await Student.findOne(query);

    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found in MongoDB' });
    }

    res.status(200).json({ success: true, student });
  } catch (error) {
    next(error);
  }
};

exports.createStudent = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const {
      name,
      email,
      gradeClass,
      section,
      rollNo,
      parentName,
      phone,
      address,
      studentType,
      busRoute,
      busNumber,
      busStop,
      hostelBlock,
      hostelRoom,
    } = req.body;

    const count = await Student.countDocuments();
    const studentId = `STU-${1001 + count}`;

    const student = await Student.create({
      studentId,
      name,
      email,
      gradeClass: gradeClass || 'Grade 10',
      section: section || 'A',
      rollNo: rollNo || `${1040 + count}`,
      parentName: parentName || 'Not specified',
      phone: phone || '',
      address: address || '',
      studentType: studentType || 'Day Scholar',
      busRoute: busRoute || 'Route 4 — City Center to Main Campus',
      busNumber: busNumber || 'DL-01-AB-1042',
      busStop: busStop || address || '',
      hostelBlock: hostelBlock || 'Tagore Boys Hostel (Block A)',
      hostelRoom: hostelRoom || 'Room 204',
      attendancePercent: 100,
      status: 'Active',
    });

    res.status(201).json({ success: true, student });
  } catch (error) {
    next(error);
  }
};

exports.deleteStudent = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const query = mongoose.Types.ObjectId.isValid(req.params.id)
      ? { _id: req.params.id }
      : { studentId: req.params.id };

    const student = await Student.findOneAndDelete(query);
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found in MongoDB' });
    }
    res.status(200).json({ success: true, message: 'Student deleted successfully from MongoDB Atlas' });
  } catch (error) {
    next(error);
  }
};
