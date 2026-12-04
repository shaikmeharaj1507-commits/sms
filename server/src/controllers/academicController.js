const Department = require('../models/Department');
const AcademicClass = require('../models/AcademicClass');
const Subject = require('../models/Subject');
const Teacher = require('../models/Teacher');
const Student = require('../models/Student');
const Institution = require('../models/Institution');
const { getBoundsForGradeRange, getAllowedGradesForRange, isGradeWithinRange, extractGradeNumber, normalizeGradeRange } = require('../utils/gradeScope');
const { getTenantId } = require('../utils/tenantScope');
const { logAudit } = require('../utils/auditLogger');
const { emitRealtimeEvent } = require('../utils/realtimeEvents');

const SECTION_MAX_CAPACITY = 50;

const resolveRequestGradeRange = async (req) => {
  if (req.institution?.gradeRange) return normalizeGradeRange(req.institution.gradeRange);
  const tid = getTenantId(req) || req.user?.institutionId;
  if (!tid) return '1-10';
  const inst = await Institution.findById(tid).select('gradeRange').lean().catch(() => null);
  return normalizeGradeRange(inst?.gradeRange);
};

const isWithinSchoolGrades = (gradeStr = '', range = '1-10') => isGradeWithinRange(gradeStr, range);

const nextAlphabetCode = (idx) => {
  let n = idx;
  let code = '';
  do {
    code = String.fromCharCode(65 + (n % 26)) + code;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return code;
};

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
    const [gradeRange, classes, students] = await Promise.all([
      resolveRequestGradeRange(req),
      AcademicClass.find().sort({ grade: 1, section: 1 }),
      Student.find(),
    ]);
    const bounds = getBoundsForGradeRange(gradeRange);
    const allowedGrades = getAllowedGradesForRange(gradeRange);

    const enriched = classes
      .filter((cls) => {
        const num = extractGradeNumber(cls.grade);
        return num === null || (num >= bounds.min && num <= bounds.max);
      })
      .map((cls) => {
        const clsGradeNum = extractGradeNumber(cls.grade);
        const enrolled = students.filter((s) => {
          const stuGradeNum = extractGradeNumber(s.gradeClass || '');
          const gradeMatches =
            clsGradeNum !== null && stuGradeNum !== null
              ? clsGradeNum === stuGradeNum
              : (s.gradeClass || '').toLowerCase().trim() === cls.grade.toLowerCase().trim();
          return (
            gradeMatches &&
            (!cls.section || (s.section || '').toLowerCase().trim() === cls.section.toLowerCase().trim())
          );
        }).length;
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

    res.status(200).json({
      success: true,
      count: enriched.length,
      gradeRange,
      gradeRangeLabel: bounds.label,
      allowedGrades,
      data: enriched,
      classes: enriched,
    });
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
    const gradeRange = await resolveRequestGradeRange(req);
    const bounds = getBoundsForGradeRange(gradeRange);
    const gradeNum = extractGradeNumber(grade);
    if (!gradeNum || gradeNum < bounds.min || gradeNum > bounds.max) {
      return res.status(400).json({
        success: false,
        message: `Grade must be within your institution's configured ${bounds.label} (Grade ${bounds.min} to Grade ${bounds.max}).`,
      });
    }
    const cleanSection = String(section).trim().toUpperCase();
    if (!/^[A-Za-z]+$/.test(cleanSection)) {
      return res.status(400).json({ success: false, message: 'Section name must use alphabets only (e.g. A, B, C).' });
    }
    const requestedCap = Number(capacity) || SECTION_MAX_CAPACITY;
    const finalCapacity = Math.min(Math.max(requestedCap, 1), SECTION_MAX_CAPACITY);

    const cls = await AcademicClass.create({
      grade: `Grade ${gradeNum}`,
      section: cleanSection,
      room: room || 'General Classroom',
      classTeacher: classTeacher || 'Unassigned',
      capacity: finalCapacity,
    });
    emitRealtimeEvent({ event: 'academics_updated', roles: ['*'], data: { action: 'CREATE_CLASS', classId: cls._id } });
    res.status(201).json({ success: true, message: 'Academic class section created!', data: cls });
  } catch (err) {
    next(err);
  }
};

exports.createSectionsByStrength = async (req, res, next) => {
  try {
    const { grade, strength, sections, roomPrefix } = req.body;
    const gradeRange = await resolveRequestGradeRange(req);
    const bounds = getBoundsForGradeRange(gradeRange);
    const gradeNum = extractGradeNumber(grade);

    if (!gradeNum || gradeNum < bounds.min || gradeNum > bounds.max) {
      return res.status(400).json({
        success: false,
        message: `Section builder supports ${bounds.label} (Grade ${bounds.min} to Grade ${bounds.max}) for your institution.`,
      });
    }

    const totalStrength = Number(strength);
    if (!Number.isFinite(totalStrength) || totalStrength < 1 || totalStrength > 1300) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid student strength between 1 and 1300.',
      });
    }

    const requiredSections = Math.ceil(totalStrength / SECTION_MAX_CAPACITY);
    const normalizedGrade = `Grade ${gradeNum}`;

    const rawSections = Array.isArray(sections) && sections.length > 0
      ? sections
      : Array.from({ length: requiredSections }, (_, idx) => ({
          section: nextAlphabetCode(idx),
        }));

    if (rawSections.length < requiredSections) {
      return res.status(400).json({
        success: false,
        message: `At ${SECTION_MAX_CAPACITY} students per section, strength ${totalStrength} requires at least ${requiredSections} section(s).`,
      });
    }

    const existingForGrade = await AcademicClass.find({
      grade: { $regex: new RegExp(`^(grade|class)?\\s*${gradeNum}$`, 'i') },
    });
    const existingNames = new Set(existingForGrade.map((c) => String(c.section || '').trim().toUpperCase()));

    const seenInBatch = new Set();
    const docsToInsert = [];

    for (let i = 0; i < rawSections.length; i++) {
      const item = typeof rawSections[i] === 'string' ? { section: rawSections[i] } : (rawSections[i] || {});
      const alpha = String(item.section || '').trim().toUpperCase();

      if (!alpha || !/^[A-Za-z]+$/.test(alpha)) {
        return res.status(400).json({
          success: false,
          message: `Invalid section name "${item.section || ''}". Please use alphabet characters only (e.g. A, B, C).`,
        });
      }
      if (seenInBatch.has(alpha)) {
        return res.status(400).json({
          success: false,
          message: `Duplicate section alphabet "${alpha}" in request.`,
        });
      }
      if (existingNames.has(alpha)) {
        return res.status(400).json({
          success: false,
          message: `Section "${alpha}" already exists for ${normalizedGrade}. Please choose another alphabet.`,
        });
      }
      seenInBatch.add(alpha);
      docsToInsert.push({
        grade: normalizedGrade,
        section: alpha,
        room: String(item.room || `${roomPrefix ? `${roomPrefix.trim()}-` : 'Room '}${gradeNum}${alpha}`).trim(),
        classTeacher: String(item.classTeacher || 'Unassigned').trim(),
        capacity: SECTION_MAX_CAPACITY,
      });
    }

    const created = await AcademicClass.insertMany(docsToInsert);

    await logAudit({
      actor: req.user?.name || 'Academic Staff',
      actorEmail: req.user?.email,
      actorRole: req.user?.role,
      action: 'CREATE_SECTIONS_BY_STRENGTH',
      resource: `${normalizedGrade} (${totalStrength} strength -> ${created.map((c) => c.section).join(', ')})`,
      req,
    });

    emitRealtimeEvent({
      event: 'academics_updated',
      roles: ['*'],
      data: { action: 'CREATE_SECTIONS_BY_STRENGTH', grade: normalizedGrade, createdCount: created.length },
    });

    res.status(201).json({
      success: true,
      message: `Created ${created.length} section(s) for ${normalizedGrade} (50 seats each, alphabets: ${created.map((c) => c.section).join(', ')}).`,
      requiredSections,
      capacityPerSection: SECTION_MAX_CAPACITY,
      data: created,
    });
  } catch (err) {
    next(err);
  }
};

exports.updateClass = async (req, res, next) => {
  try {
    const existing = await AcademicClass.findById(req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: 'Class section not found.' });

    const { section, room, classTeacher } = req.body;
    if (section !== undefined) {
      const cleanSection = String(section).trim().toUpperCase();
      if (!/^[A-Za-z]+$/.test(cleanSection)) {
        return res.status(400).json({ success: false, message: 'Section name must contain alphabets only.' });
      }
      existing.section = cleanSection;
    }
    if (room !== undefined) existing.room = String(room).trim() || 'General Classroom';
    if (classTeacher !== undefined) existing.classTeacher = String(classTeacher).trim() || 'Unassigned';
    const gradeRange = await resolveRequestGradeRange(req);
    if (isWithinSchoolGrades(existing.grade, gradeRange)) {
      existing.capacity = SECTION_MAX_CAPACITY;
    }

    await existing.save();
    emitRealtimeEvent({ event: 'academics_updated', roles: ['*'], data: { action: 'UPDATE_CLASS', classId: existing._id } });
    res.status(200).json({ success: true, message: 'Class section updated!', data: existing });
  } catch (err) {
    next(err);
  }
};

exports.deleteClass = async (req, res, next) => {
  try {
    const cls = await AcademicClass.findByIdAndDelete(req.params.id);
    if (!cls) return res.status(404).json({ success: false, message: 'Class section not found.' });
    emitRealtimeEvent({ event: 'academics_updated', roles: ['*'], data: { action: 'DELETE_CLASS', classId: req.params.id } });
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
      faculty: faculty || '',
      grade: grade || '',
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
