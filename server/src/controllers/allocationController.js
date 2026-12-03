const mongoose = require('mongoose');
const TeacherAllocation = require('../models/TeacherAllocation');
const Teacher = require('../models/Teacher');
const AcademicClass = require('../models/AcademicClass');
const Subject = require('../models/Subject');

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

// Default system structure for classes, sections, and subjects (Grade 11 excluded)
const ACADEMIC_METADATA = {
  classes: [
    { className: 'Grade 6', totalSections: 2, sections: ['Section A', 'Section B'] },
    { className: 'Grade 7', totalSections: 2, sections: ['Section A', 'Section B'] },
    { className: 'Grade 8', totalSections: 3, sections: ['Section A', 'Section B', 'Section C'] },
    { className: 'Grade 9', totalSections: 3, sections: ['Section A', 'Section B', 'Section C'] },
    { className: 'Grade 10', totalSections: 4, sections: ['Section A', 'Section B', 'Section C', 'Section D'] },
    { className: 'Grade 12', totalSections: 3, sections: ['Section A', 'Section B', 'Section C'] },
  ],
  standardSubjects: [
    'Mathematics',
    'Physics',
    'Chemistry',
    'Biology',
    'English Language & Literature',
    'Computer Science & IT',
    'Social Studies & History',
    'Economics & Business',
    'Environmental Science',
    'Hindi & Regional Languages',
    'Physical Education & Health',
  ],
  academicYears: ['2026-2027', '2027-2028'],
  semesters: ['Semester 1', 'Semester 2'],
};

// Get academic metadata (dynamically merged with Admin-uploaded classes & subjects)
exports.getMetadata = async (req, res) => {
  try {
    const [dbClasses, dbSubjects] = await Promise.all([
      AcademicClass.find().lean().catch(() => []),
      Subject.find().lean().catch(() => []),
    ]);

    const classMap = new Map();
    ACADEMIC_METADATA.classes.forEach((c) => {
      classMap.set(c.className, new Set(c.sections));
    });

    dbClasses.forEach((cls) => {
      const grade = String(cls.grade || '').trim();
      if (!grade || /grade\s*11|class\s*11/i.test(grade)) return;
      if (!classMap.has(grade)) classMap.set(grade, new Set());
      const sec = String(cls.section || 'A').trim();
      const formattedSec = /^section\s+/i.test(sec) ? sec : `Section ${sec}`;
      classMap.get(grade).add(formattedSec);
    });

    const mergedClasses = Array.from(classMap.entries()).map(([className, secSet]) => ({
      className,
      totalSections: secSet.size,
      sections: Array.from(secSet),
    }));

    const mergedSubjects = Array.from(
      new Set([...ACADEMIC_METADATA.standardSubjects, ...dbSubjects.map((s) => s.name).filter(Boolean)])
    );

    res.status(200).json({
      success: true,
      metadata: {
        ...ACADEMIC_METADATA,
        classes: mergedClasses,
        standardSubjects: mergedSubjects,
      },
    });
  } catch (err) {
    res.status(200).json({
      success: true,
      metadata: ACADEMIC_METADATA,
    });
  }
};

// Check if a specific class + section + subject is already allocated
exports.checkAllocationConflict = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { className, section, subject, academicYear = '2026-2027' } = req.query;

    if (!className || !section || !subject) {
      return res.status(400).json({
        success: false,
        message: 'className, section, and subject query parameters are required',
      });
    }

    const existingAllocation = await TeacherAllocation.findOne({
      className: className.trim(),
      section: section.trim(),
      subject: subject.trim(),
      academicYear: academicYear.trim(),
      status: 'Active',
    });

    if (existingAllocation) {
      return res.status(200).json({
        success: true,
        isAllocated: true,
        allocatedFaculty: {
          id: existingAllocation._id,
          name: existingAllocation.teacherName,
          email: existingAllocation.teacherEmail,
          teacherId: existingAllocation.teacherId,
          department: existingAllocation.department,
          className: existingAllocation.className,
          section: existingAllocation.section,
          subject: existingAllocation.subject,
          academicYear: existingAllocation.academicYear,
          roomNumber: existingAllocation.roomNumber,
          allocatedAt: existingAllocation.allocatedAt,
        },
      });
    }

    res.status(200).json({
      success: true,
      isAllocated: false,
      message: 'Class, section, and subject are available for allocation.',
    });
  } catch (error) {
    next(error);
  }
};

// Create a new teacher allocation
exports.createAllocation = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const {
      className,
      section,
      subject,
      academicYear = '2026-2027',
      roomNumber = 'Room 101',
      semester = 'Semester 1',
      periodsPerWeek = 5,
      notes = '',
      teacherEmail: reqEmail,
      teacherName: reqName,
      teacherId: reqTeacherId,
      department: reqDept,
    } = req.body;

    if (!className || !section || !subject) {
      return res.status(400).json({
        success: false,
        message: 'Class, Section, and Subject are all required for allocation.',
      });
    }

    // Determine teacher details from authenticated user or body
    let teacherEmail = req.user?.email || reqEmail;
    let teacherName = reqName;
    let teacherId = reqTeacherId;
    let department = reqDept || 'Science & Mathematics';

    if (!teacherEmail) {
      return res.status(400).json({
        success: false,
        message: 'Teacher email is required.',
      });
    }

    // Look up teacher document in MongoDB to enrich details if missing
    const teacherDoc = await Teacher.findOne({ email: teacherEmail.toLowerCase().trim() });
    if (teacherDoc) {
      teacherName = teacherName || teacherDoc.name;
      teacherId = teacherId || teacherDoc.teacherId;
      department = department || teacherDoc.department;
    } else {
      teacherName = teacherName || req.user?.firstName ? `${req.user.firstName} ${req.user.lastName || ''}`.trim() : 'Faculty Member';
      teacherId = teacherId || `TCH-${Date.now().toString().slice(-4)}`;
    }

    // Check if this class + section + subject is already allocated
    const existingAllocation = await TeacherAllocation.findOne({
      className: className.trim(),
      section: section.trim(),
      subject: subject.trim(),
      academicYear: academicYear.trim(),
      status: 'Active',
    });

    if (existingAllocation) {
      const isSameTeacher = existingAllocation.teacherEmail.toLowerCase() === teacherEmail.toLowerCase().trim();

      if (isSameTeacher) {
        return res.status(400).json({
          success: false,
          conflict: true,
          isSameTeacher: true,
          message: `You are already allocated to ${className} (${section}) for ${subject}.`,
          allocatedFaculty: existingAllocation,
        });
      }

      // Conflict: Another faculty is already allocated!
      return res.status(409).json({
        success: false,
        conflict: true,
        isSameTeacher: false,
        message: `Allocation Conflict: ${className} (${section}) for ${subject} is already allocated to Faculty: ${existingAllocation.teacherName} (${existingAllocation.teacherEmail}).`,
        allocatedFaculty: {
          name: existingAllocation.teacherName,
          email: existingAllocation.teacherEmail,
          teacherId: existingAllocation.teacherId,
          department: existingAllocation.department,
          className: existingAllocation.className,
          section: existingAllocation.section,
          subject: existingAllocation.subject,
          allocatedAt: existingAllocation.allocatedAt,
        },
      });
    }

    // Create the allocation in MongoDB Atlas
    const allocation = await TeacherAllocation.create({
      teacherId,
      teacherName,
      teacherEmail: teacherEmail.toLowerCase().trim(),
      department,
      className: className.trim(),
      section: section.trim(),
      subject: subject.trim(),
      academicYear: academicYear.trim(),
      roomNumber: roomNumber.trim(),
      semester: semester.trim(),
      periodsPerWeek: Number(periodsPerWeek) || 5,
      notes: notes.trim(),
      status: 'Active',
    });

    // Also update the Teacher model assignedClasses list in Atlas
    const classTag = `${className.trim()}-${section.trim().replace(/^Section\s+/i, '')}`;
    await Teacher.findOneAndUpdate(
      { email: teacherEmail.toLowerCase().trim() },
      { $addToSet: { assignedClasses: classTag } },
      { upsert: false }
    );

    res.status(201).json({
      success: true,
      message: `Successfully allocated ${className} (${section}) - ${subject} to ${teacherName}.`,
      allocation,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        conflict: true,
        message: 'This Class, Section, and Subject is already allocated.',
      });
    }
    next(error);
  }
};

// Get allocations (with optional filtering)
exports.getAllocations = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { teacherEmail, className, section, subject, academicYear } = req.query;
    const filter = { status: 'Active' };

    if (teacherEmail) {
      filter.teacherEmail = teacherEmail.toLowerCase().trim();
    }
    if (className) {
      filter.className = className.trim();
    }
    if (section) {
      filter.section = section.trim();
    }
    if (subject) {
      filter.subject = subject.trim();
    }
    if (academicYear) {
      filter.academicYear = academicYear.trim();
    }

    const allocations = await TeacherAllocation.find(filter).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: allocations.length,
      allocations,
    });
  } catch (error) {
    next(error);
  }
};

// Release / delete allocation
exports.deleteAllocation = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { id } = req.params;
    const allocation = await TeacherAllocation.findByIdAndDelete(id);

    if (!allocation) {
      return res.status(404).json({
        success: false,
        message: 'Allocation record not found.',
      });
    }

    res.status(200).json({
      success: true,
      message: `Allocation for ${allocation.className} (${allocation.section}) - ${allocation.subject} released successfully.`,
    });
  } catch (error) {
    next(error);
  }
};

