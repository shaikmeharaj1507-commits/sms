const mongoose = require('mongoose');
const TeacherAllocation = require('../models/TeacherAllocation');
const Teacher = require('../models/Teacher');
const AcademicClass = require('../models/AcademicClass');
const Subject = require('../models/Subject');
const { emitRealtimeEvent } = require('../utils/realtimeEvents');
const InstitutionSetting = require('../models/InstitutionSetting');
const Institution = require('../models/Institution');
const { getBoundsForGradeRange, getAllowedGradesForRange, extractGradeNumber, normalizeGradeRange } = require('../utils/gradeScope');
const { getTenantId } = require('../utils/tenantScope');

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

const getDynamicAcademicYears = async () => {
  const currentYear = new Date().getFullYear();
  const defaults = [`${currentYear}-${currentYear + 1}`, `${currentYear + 1}-${currentYear + 2}`];
  const setting = await InstitutionSetting.findOne().lean().catch(() => null);
  if (setting?.academicYear) {
    return Array.from(new Set([setting.academicYear, ...defaults]));
  }
  return defaults;
};

// Get academic metadata strictly from MongoDB collections & institution grade range
exports.getMetadata = async (req, res) => {
  try {
    const tenantId = getTenantId(req) || req.user?.institutionId;
    const inst = req.institution || (tenantId ? await Institution.findById(tenantId).select('gradeRange').lean().catch(() => null) : null);
    const gradeRange = normalizeGradeRange(inst?.gradeRange);
    const bounds = getBoundsForGradeRange(gradeRange);
    const allowedGrades = getAllowedGradesForRange(gradeRange);

    const [dbClasses, dbSubjects, academicYears] = await Promise.all([
      AcademicClass.find().lean().catch(() => []),
      Subject.find().lean().catch(() => []),
      getDynamicAcademicYears(),
    ]);

    const classMap = new Map();
    dbClasses.forEach((cls) => {
      const num = extractGradeNumber(cls.grade);
      if (num !== null && (num < bounds.min || num > bounds.max)) return;
      const grade = num !== null ? `Grade ${num}` : String(cls.grade || '').trim();
      if (!grade) return;
      if (!classMap.has(grade)) classMap.set(grade, new Set());
      const rawSec = String(cls.section || 'A').trim();
      const cleanedSec = rawSec.replace(/^section\s*/i, '').trim().toUpperCase() || 'A';
      classMap.get(grade).add(`Section ${cleanedSec}`);
    });

    if (classMap.size === 0) {
      allowedGrades.forEach((g) => {
        classMap.set(g, new Set(['Section A', 'Section B']));
      });
    }

    const classes = Array.from(classMap.entries()).map(([className, secSet]) => ({
      className,
      totalSections: secSet.size,
      sections: Array.from(secSet).sort(),
    }));

    const standardSubjects = Array.from(
      new Set(dbSubjects.map((s) => s.name).filter(Boolean))
    );

    res.status(200).json({
      success: true,
      metadata: {
        gradeRange,
        allowedGrades,
        classes,
        standardSubjects,
        academicYears,
        semesters: ['Term 1 Exams', 'Half Yearly Exams', 'Term 2 Exams', 'Annual Exams'],
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: 'Failed to load academic metadata from database.',
    });
  }
};

// Check if a specific class + section + subject is already allocated
exports.checkAllocationConflict = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const currentYear = new Date().getFullYear();
    const defaultYear = `${currentYear}-${currentYear + 1}`;
    const { className, section, subject, academicYear = defaultYear } = req.query;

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

    const currentYear = new Date().getFullYear();
    const {
      className,
      section,
      subject,
      academicYear = `${currentYear}-${currentYear + 1}`,
      roomNumber = '',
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

    // Determine teacher details: Principal/Admin can allocate any selected teacher; Teacher allocates self
    const isPrincipalOrAdmin = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'ADMIN'].includes(
      String(req.user?.role || '').toUpperCase()
    );
    let teacherEmail = isPrincipalOrAdmin && reqEmail ? reqEmail : (reqEmail || req.user?.email);
    let teacherName = reqName;
    let teacherId = reqTeacherId;
    let department = reqDept || 'General Academics';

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
      department = teacherDoc.department || department;
    } else {
      teacherName = teacherName || req.user?.name || 'Faculty Member';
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
    emitRealtimeEvent({
      event: 'allocation_updated',
      roles: ['ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'SUPER_ADMIN', 'TEACHER', 'STUDENT', 'PARENT'],
      emails: [teacherEmail],
      data: { allocationId: allocation._id, className: allocation.className, section: allocation.section },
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

