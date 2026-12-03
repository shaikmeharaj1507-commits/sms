const Department = require('../models/Department');
const AcademicClass = require('../models/AcademicClass');
const Subject = require('../models/Subject');
const Teacher = require('../models/Teacher');
const Student = require('../models/Student');
const { logAudit } = require('../utils/auditLogger');

// -------------------------------------------------------------
// DEPARTMENTS
// -------------------------------------------------------------
exports.getDepartments = async (req, res, next) => {
  try {
    const [departments, teachers, students, subjects] = await Promise.all([
      Department.find().sort({ createdAt: -1 }),
      Teacher.find(),
      Student.find(),
      Subject.find(),
    ]);

    const enriched = departments.map((dept) => {
      const deptName = dept.name.toLowerCase();
      const facultyCount = teachers.filter((t) =>
        (t.department || '').toLowerCase().includes(deptName) || deptName.includes((t.department || '').toLowerCase())
      ).length;
      const coursesCount = subjects.filter((s) =>
        (s.department || '').toLowerCase() === deptName
      ).length;
      return {
        _id: dept._id,
        id: dept._id,
        name: dept.name,
        code: dept.code,
        hodName: dept.hodName,
        head: dept.hodName,
        email: dept.email,
        facultyCount,
        studentCount: students.length,
        coursesCount,
      };
    });

    res.status(200).json({ success: true, count: enriched.length, data: enriched, departments: enriched });
  } catch (err) {
    next(err);
  }
};

exports.createDepartment = async (req, res, next) => {
  try {
    const { name, code, hodName, head, email } = req.body;
    if (!name || !code) {
      return res.status(400).json({ success: false, message: 'Department name and code are required.' });
    }
    const existing = await Department.findOne({ $or: [{ name: name.trim() }, { code: code.trim().toUpperCase() }] });
    if (existing) {
      return res.status(400).json({ success: false, message: 'A department with this name or code already exists.' });
    }
    const dept = await Department.create({
      name: name.trim(),
      code: code.trim().toUpperCase(),
      hodName: hodName || head || 'To be appointed',
      email: email || `${code.trim().toLowerCase()}@institution.edu`,
    });
    await logAudit({
      actor: req.user?.name || 'Admin',
      actorEmail: req.user?.email,
      actorRole: req.user?.role,
      action: 'CREATE_DEPARTMENT',
      resource: `${dept.name} (${dept.code})`,
      req,
    });
    res.status(201).json({ success: true, message: 'Department created successfully!', data: dept });
  } catch (err) {
    next(err);
  }
};

exports.deleteDepartment = async (req, res, next) => {
  try {
    const dept = await Department.findByIdAndDelete(req.params.id);
    if (!dept) return res.status(404).json({ success: false, message: 'Department not found.' });
    res.status(200).json({ success: true, message: 'Department deleted successfully.' });
  } catch (err) {
    next(err);
  }
};

// -------------------------------------------------------------
// ACADEMIC CLASSES / SECTIONS
// -------------------------------------------------------------
exports.getClasses = async (req, res, next) => {
  try {
    const [classes, students] = await Promise.all([
      AcademicClass.find().sort({ grade: 1, section: 1 }),
      Student.find(),
    ]);

    const enriched = classes.map((cls) => {
      const enrolled = students.filter(
        (s) =>
          (s.gradeClass || '').toLowerCase().trim() === cls.grade.toLowerCase().trim() &&
          (!cls.section || (s.section || '').toLowerCase().trim() === cls.section.toLowerCase().trim())
      ).length;
      return {
        _id: cls._id,
        id: cls._id,
        grade: cls.grade,
        section: cls.section,
        room: cls.room,
        classTeacher: cls.classTeacher,
        capacity: cls.capacity,
        enrolled,
      };
    });

    res.status(200).json({ success: true, count: enriched.length, data: enriched, classes: enriched });
  } catch (err) {
    next(err);
  }
};

exports.createClass = async (req, res, next) => {
  try {
    const { grade, section, room, classTeacher, capacity } = req.body;
    if (!grade || !section) {
      return res.status(400).json({ success: false, message: 'Grade and section are required.' });
    }
    const cls = await AcademicClass.create({
      grade: grade.trim(),
      section: section.trim(),
      room: room || 'General Classroom',
      classTeacher: classTeacher || 'Unassigned',
      capacity: Number(capacity) || 40,
    });
    res.status(201).json({ success: true, message: 'Academic class section created!', data: cls });
  } catch (err) {
    next(err);
  }
};

exports.deleteClass = async (req, res, next) => {
  try {
    const cls = await AcademicClass.findByIdAndDelete(req.params.id);
    if (!cls) return res.status(404).json({ success: false, message: 'Class section not found.' });
    res.status(200).json({ success: true, message: 'Class section removed.' });
  } catch (err) {
    next(err);
  }
};

// -------------------------------------------------------------
// SUBJECTS / COURSES
// -------------------------------------------------------------
exports.getSubjects = async (req, res, next) => {
  try {
    const subjects = await Subject.find().sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: subjects.length, data: subjects, subjects });
  } catch (err) {
    next(err);
  }
};

exports.createSubject = async (req, res, next) => {
  try {
    const { name, code, department, credits, hoursPerWeek, faculty, grade, type } = req.body;
    if (!name || !code || !department) {
      return res.status(400).json({ success: false, message: 'Subject name, code, and department are required.' });
    }
    const subject = await Subject.create({
      name: name.trim(),
      code: code.trim().toUpperCase(),
      department: department.trim(),
      credits: Number(credits) || 4,
      hoursPerWeek: Number(hoursPerWeek) || 4,
      faculty: faculty || 'Assigned Faculty',
      grade: grade || 'Grade 10',
      type: type || 'Core',
    });
    res.status(201).json({ success: true, message: 'Subject created successfully!', data: subject });
  } catch (err) {
    next(err);
  }
};

exports.deleteSubject = async (req, res, next) => {
  try {
    const sub = await Subject.findByIdAndDelete(req.params.id);
    if (!sub) return res.status(404).json({ success: false, message: 'Subject not found.' });
    res.status(200).json({ success: true, message: 'Subject deleted successfully.' });
  } catch (err) {
    next(err);
  }
};
