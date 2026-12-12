const StudentHealthProfile = require('../models/StudentHealthProfile');
const InfirmaryVisit = require('../models/InfirmaryVisit');
const Student = require('../models/Student');
const { resolveStudentForUser } = require('../utils/resolveStudentForUser');
const { logAudit } = require('../utils/auditLogger');
const { emitRealtimeEvent } = require('../utils/realtimeEvents');

exports.getHealthOverview = async (req, res, next) => {
  try {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [
      visits,
      profiles,
      students,
      todayVisitsCount,
    ] = await Promise.all([
      InfirmaryVisit.find().sort({ checkInAt: -1 }).limit(40),
      StudentHealthProfile.find().sort({ updatedAt: -1 }).limit(80),
      Student.find({ status: 'Active' }).select('_id studentId name email parentEmail gradeClass section rollNo parentPhone').sort({ name: 1 }),
      InfirmaryVisit.countDocuments({ checkInAt: { $gte: startOfToday } }),
    ]);

    const restingCount = visits.filter((v) => v.disposition === 'RESTING_IN_CLINIC' && !v.checkOutAt).length;
    const pickupAlertsCount = visits.filter((v) => v.disposition === 'PARENT_PICKUP_REQUIRED' && !v.checkOutAt).length;

    res.status(200).json({
      success: true,
      data: {
        stats: {
          restingCount,
          pickupAlertsCount,
          todayVisitsCount,
          profilesCount: profiles.length,
          totalActiveStudents: students.length,
        },
        visits,
        profiles,
        students,
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.getMyChildHealth = async (req, res, next) => {
  try {
    const { student, awaitingApproval } = await resolveStudentForUser(req.user);
    if (!student || (req.user?.role === 'PARENT' && awaitingApproval)) {
      return res.status(200).json({
        success: true,
        awaitingApproval: Boolean(awaitingApproval),
        profile: null,
        visits: [],
      });
    }

    const [profile, visits] = await Promise.all([
      StudentHealthProfile.findOne({ studentId: student._id }),
      InfirmaryVisit.find({ studentId: student._id }).sort({ checkInAt: -1 }).limit(20),
    ]);

    res.status(200).json({
      success: true,
      awaitingApproval: false,
      student: {
        _id: student._id,
        name: student.name,
        gradeClass: student.gradeClass,
        section: student.section,
      },
      profile: profile || null,
      visits,
    });
  } catch (err) {
    next(err);
  }
};

exports.getHealthProfiles = async (req, res, next) => {
  try {
    const profiles = await StudentHealthProfile.find().sort({ updatedAt: -1 });
    res.status(200).json({ success: true, count: profiles.length, profiles, data: profiles });
  } catch (err) {
    next(err);
  }
};

exports.upsertHealthProfile = async (req, res, next) => {
  try {
    const {
      bloodGroup,
      allergies,
      chronicConditions,
      emergencyContactName,
      emergencyContactPhone,
      vaccinationNotes,
    } = req.body;

    const student = await Student.findById(req.params.studentId);
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found in this institution.' });
    }

    const parsedAllergies = Array.isArray(allergies)
      ? allergies.map((a) => String(a).trim()).filter(Boolean)
      : String(allergies || '')
          .split(',')
          .map((a) => a.trim())
          .filter(Boolean);

    const profile = await StudentHealthProfile.findOneAndUpdate(
      { studentId: student._id },
      {
        studentId: student._id,
        studentName: student.name,
        studentEmail: student.email || '',
        gradeClass: student.gradeClass || '',
        section: student.section || '',
        bloodGroup: String(bloodGroup || 'Unknown').trim(),
        allergies: parsedAllergies,
        chronicConditions: String(chronicConditions || '').trim(),
        emergencyContactName: String(emergencyContactName || student.parentName || '').trim(),
        emergencyContactPhone: String(emergencyContactPhone || student.parentPhone || student.phone || '').trim(),
        vaccinationNotes: String(vaccinationNotes || '').trim(),
        updatedBy: req.user?.name || 'Campus Nurse',
      },
      { upsert: true, new: true }
    );

    emitRealtimeEvent({
      event: 'health_updated',
      roles: ['NURSE', 'PRINCIPAL', 'INSTITUTION_ADMIN'],
      emails: [student.email, student.parentEmail].filter(Boolean),
      data: { action: 'PROFILE_UPDATED', studentId: student._id },
    });

    res.status(200).json({ success: true, message: `Health profile saved for ${student.name}.`, profile, data: profile });
  } catch (err) {
    next(err);
  }
};

exports.getInfirmaryVisits = async (req, res, next) => {
  try {
    const visits = await InfirmaryVisit.find().sort({ checkInAt: -1 }).limit(100);
    res.status(200).json({ success: true, count: visits.length, visits, data: visits });
  } catch (err) {
    next(err);
  }
};

exports.createInfirmaryVisit = async (req, res, next) => {
  try {
    const {
      studentId,
      symptoms,
      temperature,
      treatmentGiven,
      disposition = 'RESTING_IN_CLINIC',
    } = req.body;

    if (!studentId || !symptoms) {
      return res.status(400).json({ success: false, message: 'Student selection and symptoms are required.' });
    }

    const student = await Student.findById(studentId);
    if (!student) return res.status(404).json({ success: false, message: 'Student not found in this institution.' });

    const validDisposition = [
      'RESTING_IN_CLINIC',
      'RETURNED_TO_CLASS',
      'PARENT_PICKUP_REQUIRED',
      'HOSPITAL_REFERRAL',
    ].includes(disposition)
      ? disposition
      : 'RESTING_IN_CLINIC';

    const urgentNotify = ['PARENT_PICKUP_REQUIRED', 'HOSPITAL_REFERRAL'].includes(validDisposition);

    const visit = await InfirmaryVisit.create({
      studentId: student._id,
      studentName: student.name,
      studentEmail: student.email || '',
      parentEmail: student.parentEmail || '',
      gradeClass: student.gradeClass || '',
      section: student.section || '',
      symptoms: String(symptoms).trim(),
      temperature: String(temperature || '').trim(),
      treatmentGiven: String(treatmentGiven || '').trim(),
      disposition: validDisposition,
      parentNotified: urgentNotify,
      checkInAt: new Date(),
      checkOutAt: validDisposition === 'RETURNED_TO_CLASS' ? new Date() : null,
      attendedBy: req.user?.name || 'Campus Nurse',
    });

    await logAudit({
      actor: req.user?.name || 'Campus Nurse',
      actorEmail: req.user?.email,
      actorRole: req.user?.role,
      action: 'LOG_INFIRMARY_VISIT',
      resource: `${student.name} (${validDisposition})`,
      req,
    });

    emitRealtimeEvent({
      event: 'health_updated',
      roles: ['NURSE', 'PRINCIPAL', 'INSTITUTION_ADMIN', 'TEACHER', ...(student.studentType === 'Hostel' ? ['WARDEN'] : [])],
      emails: [student.email, student.parentEmail].filter(Boolean),
      data: {
        action: 'VISIT_LOGGED',
        visitId: visit._id,
        studentName: student.name,
        disposition: visit.disposition,
        urgent: urgentNotify,
      },
    });

    res.status(201).json({
      success: true,
      message: urgentNotify
        ? `Infirmary log saved & urgent pickup alert sent for ${student.name}.`
        : `Infirmary visit recorded for ${student.name}.`,
      visit,
      data: visit,
    });
  } catch (err) {
    next(err);
  }
};

exports.updateInfirmaryVisit = async (req, res, next) => {
  try {
    const { treatmentGiven, disposition } = req.body;
    const visit = await InfirmaryVisit.findById(req.params.id);
    if (!visit) return res.status(404).json({ success: false, message: 'Infirmary visit not found.' });

    if (treatmentGiven !== undefined) visit.treatmentGiven = String(treatmentGiven).trim();
    if (
      disposition &&
      ['RESTING_IN_CLINIC', 'RETURNED_TO_CLASS', 'PARENT_PICKUP_REQUIRED', 'HOSPITAL_REFERRAL'].includes(disposition)
    ) {
      visit.disposition = disposition;
      if (disposition === 'RETURNED_TO_CLASS') {
        visit.checkOutAt = new Date();
      }
      if (['PARENT_PICKUP_REQUIRED', 'HOSPITAL_REFERRAL'].includes(disposition)) {
        visit.parentNotified = true;
      }
    }

    await visit.save();

    emitRealtimeEvent({
      event: 'health_updated',
      roles: ['NURSE', 'PRINCIPAL', 'INSTITUTION_ADMIN'],
      emails: [visit.studentEmail, visit.parentEmail].filter(Boolean),
      data: { action: 'VISIT_UPDATED', visitId: visit._id, disposition: visit.disposition },
    });

    res.status(200).json({ success: true, message: 'Clinic record updated.', visit, data: visit });
  } catch (err) {
    next(err);
  }
};
