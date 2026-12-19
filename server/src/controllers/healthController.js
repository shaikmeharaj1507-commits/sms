const StudentHealthProfile = require('../models/StudentHealthProfile');
const InfirmaryVisit = require('../models/InfirmaryVisit');
const Student = require('../models/Student');
const { resolveStudentForUser, escapeRegex } = require('../utils/resolveStudentForUser');
const { logAudit } = require('../utils/auditLogger');
const { emitRealtimeEvent } = require('../utils/realtimeEvents');

const LOCATIONS = ['Playground', 'Classroom', 'Lab', 'Cafeteria', 'School Bus', 'Washroom'];
const INCIDENT_CATEGORIES = [
  'Physical Injury',
  'Sudden Illness',
  'Allergic Reaction / Pre-existing Condition',
];
const SPECIFIC_CONDITIONS = [
  'Cut',
  'Bruise',
  'Sprain',
  'Fracture',
  'Head Bump',
  'Fever',
  'Stomach Ache',
  'Headache',
  'Dizziness',
  'Vomiting',
  'Asthma',
  'Nosebleed',
];
const SEVERITY_LEVELS = ['Minor', 'Moderate', 'Severe / Emergency'];
const FIRST_AID_OPTIONS = [
  'Wound Cleaned/Bandaged',
  'Ice Pack',
  'Rest in Sick Room',
  'Temperature Checked',
  'Oral Rehydration',
];
const STATUS_OPTIONS = [
  'Returned to Class',
  'Resting in Infirmary',
  'Sent Home with Parents',
  'Hospitalized',
];
const SPOKEN_TO_OPTIONS = ['', 'Mother', 'Father', 'Guardian'];

const STATUS_TO_DISPOSITION = {
  'Returned to Class': 'RETURNED_TO_CLASS',
  'Resting in Infirmary': 'RESTING_IN_CLINIC',
  'Sent Home with Parents': 'PARENT_PICKUP_REQUIRED',
  Hospitalized: 'HOSPITAL_REFERRAL',
};

const DISPOSITION_TO_STATUS = {
  RETURNED_TO_CLASS: 'Returned to Class',
  RESTING_IN_CLINIC: 'Resting in Infirmary',
  PARENT_PICKUP_REQUIRED: 'Sent Home with Parents',
  HOSPITAL_REFERRAL: 'Hospitalized',
};

const sanitizeMedicalDocument = (docInput) => {
  if (!docInput) return { document: null };
  if (typeof docInput !== 'object') return { error: 'Invalid medical document payload.' };
  const fileName = String(docInput.fileName || '').trim();
  const dataUrl = String(docInput.dataUrl || '').trim();
  if (!fileName && !dataUrl) return { document: null };
  if (!fileName || !dataUrl.startsWith('data:')) {
    return { error: 'Medical document must include a valid file name and file data.' };
  }
  if (dataUrl.length > 10 * 1024 * 1024) {
    return { error: 'Uploaded medical document exceeds the 7 MB limit.' };
  }
  return {
    document: {
      fileName: fileName.slice(0, 180),
      mimeType: String(docInput.mimeType || 'application/octet-stream').trim().slice(0, 120),
      fileSize: Number(docInput.fileSize || 0),
      dataUrl,
      uploadedAt: new Date(),
    },
  };
};

const resolveTargetStudent = async ({ studentId, rollNumber, studentName }) => {
  if (studentId) {
    const byId = await Student.findById(studentId).catch(() => null);
    if (byId) return byId;
  }
  const cleanRoll = String(rollNumber || '').trim();
  if (cleanRoll) {
    const rollRegex = new RegExp(`^${escapeRegex(cleanRoll)}$`, 'i');
    const byRoll = await Student.findOne({ $or: [{ rollNo: rollRegex }, { studentId: rollRegex }] });
    if (byRoll) return byRoll;
  }
  const cleanName = String(studentName || '').trim();
  if (cleanName) {
    const nameRegex = new RegExp(`^${escapeRegex(cleanName)}$`, 'i');
    const byName = await Student.findOne({ name: nameRegex });
    if (byName) return byName;
  }
  return null;
};

exports.getHealthOverview = async (req, res, next) => {
  try {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [visits, students, todayVisitsCount] = await Promise.all([
      InfirmaryVisit.find().sort({ incidentDateTime: -1, checkInAt: -1 }).limit(60),
      Student.find({ status: { $ne: 'Inactive' } })
        .select('_id studentId name email parentName parentEmail gradeClass section rollNo phone studentType')
        .sort({ name: 1 }),
      InfirmaryVisit.countDocuments({ incidentDateTime: { $gte: startOfToday } }),
    ]);

    const restingCount = visits.filter((v) => v.currentStatus === 'Resting in Infirmary').length;
    const pickupAlertsCount = visits.filter((v) =>
      ['Sent Home with Parents', 'Hospitalized'].includes(v.currentStatus)
    ).length;
    const pendingAckCount = visits.filter((v) => v.parentAcknowledgment === 'Pending').length;

    res.status(200).json({
      success: true,
      data: {
        stats: {
          restingCount,
          pickupAlertsCount,
          todayVisitsCount,
          pendingAckCount,
          totalActiveStudents: students.length,
        },
        visits,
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

    const rollOrStudentMatchers = [{ studentId: student._id }];
    if (student.rollNo) rollOrStudentMatchers.push({ rollNumber: student.rollNo });
    if (student.email) rollOrStudentMatchers.push({ studentEmail: student.email });

    const [profile, visits] = await Promise.all([
      StudentHealthProfile.findOne({ studentId: student._id }),
      InfirmaryVisit.find({ $or: rollOrStudentMatchers })
        .sort({ incidentDateTime: -1, checkInAt: -1 })
        .limit(20),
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
        emergencyContactPhone: String(emergencyContactPhone || student.phone || '').trim(),
        vaccinationNotes: String(vaccinationNotes || '').trim(),
        updatedBy: req.user?.name || 'Campus Nurse',
      },
      { upsert: true, new: true }
    );

    emitRealtimeEvent({
      event: 'health_updated',
      roles: ['NURSE', 'PRINCIPAL', 'INSTITUTION_ADMIN'],
      emails: [student.email, student.parentEmail].filter(Boolean),
      institutionId: profile.institutionId || req.tenantId || req.user?.institutionId,
      data: { action: 'PROFILE_UPDATED', studentId: student._id },
    });

    res.status(200).json({ success: true, message: `Health profile saved for ${student.name}.`, profile, data: profile });
  } catch (err) {
    next(err);
  }
};

exports.getInfirmaryVisits = async (req, res, next) => {
  try {
    const visits = await InfirmaryVisit.find().sort({ incidentDateTime: -1, checkInAt: -1 }).limit(100);
    res.status(200).json({ success: true, count: visits.length, visits, data: visits });
  } catch (err) {
    next(err);
  }
};

exports.createInfirmaryVisit = async (req, res, next) => {
  try {
    const {
      studentId,
      studentName,
      classSection,
      gradeClass,
      section,
      rollNumber,
      incidentDateTime,
      locationOnCampus,
      reportedBy,
      incidentCategory,
      specificCondition,
      severityLevel,
      incidentDescription,
      firstAidProvided,
      medicationGiven,
      currentStatus,
      medicalDocument,
      parentContacted,
      timeOfCall,
      spokenTo,
      parentAcknowledgment,
      // legacy fallback support
      symptoms,
      disposition,
    } = req.body;

    const student = await resolveTargetStudent({ studentId, rollNumber, studentName });
    const resolvedName = String(studentName || student?.name || '').trim();
    if (!resolvedName) {
      return res.status(400).json({ success: false, message: 'Student name is required.' });
    }

    const resolvedGradeClass = student?.gradeClass || String(gradeClass || '').trim();
    const resolvedSection = student?.section || String(section || '').trim();
    const derivedClassSection =
      String(classSection || '').trim() ||
      [resolvedGradeClass, resolvedSection].filter(Boolean).join(' - ');
    const derivedRoll = String(rollNumber || student?.rollNo || student?.studentId || '').trim();

    const safeLocation = LOCATIONS.includes(locationOnCampus) ? locationOnCampus : 'Classroom';
    const safeCategory = INCIDENT_CATEGORIES.includes(incidentCategory) ? incidentCategory : 'Sudden Illness';
    const safeCondition = SPECIFIC_CONDITIONS.includes(specificCondition) ? specificCondition : 'Fever';
    const safeSeverity = SEVERITY_LEVELS.includes(severityLevel) ? severityLevel : 'Minor';

    const rawFirstAid = Array.isArray(firstAidProvided) ? firstAidProvided : [];
    const safeFirstAid = rawFirstAid.filter((item) => FIRST_AID_OPTIONS.includes(item));

    const resolvedStatus = STATUS_OPTIONS.includes(currentStatus)
      ? currentStatus
      : DISPOSITION_TO_STATUS[disposition] || 'Resting in Infirmary';
    const mappedDisposition = STATUS_TO_DISPOSITION[resolvedStatus] || 'RESTING_IN_CLINIC';

    const safeParentContacted = parentContacted === 'Yes' ? 'Yes' : 'No';
    const safeSpokenTo = SPOKEN_TO_OPTIONS.includes(spokenTo) ? spokenTo : '';
    const safeAck = parentAcknowledgment === 'Verified' ? 'Verified' : 'Pending';

    const { document: safeDocument, error: docError } = sanitizeMedicalDocument(medicalDocument);
    if (docError) {
      return res.status(400).json({ success: false, message: docError });
    }

    const parsedDate = incidentDateTime ? new Date(incidentDateTime) : new Date();
    const safeDate = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
    const descText = String(incidentDescription || symptoms || '').trim();
    const staffDisplay =
      String(reportedBy || '').trim() ||
      `${req.user?.name || 'Campus Nurse'} (${req.user?.role || 'NURSE'})`;

    const urgentNotify =
      safeSeverity === 'Severe / Emergency' ||
      ['Sent Home with Parents', 'Hospitalized'].includes(resolvedStatus);

    const visit = await InfirmaryVisit.create({
      studentId: student?._id || null,
      studentName: resolvedName,
      classSection: derivedClassSection,
      rollNumber: derivedRoll,
      incidentDateTime: safeDate,
      locationOnCampus: safeLocation,
      reportedBy: staffDisplay,
      incidentCategory: safeCategory,
      specificCondition: safeCondition,
      severityLevel: safeSeverity,
      incidentDescription: descText,
      firstAidProvided: safeFirstAid,
      medicationGiven: String(medicationGiven || '').trim(),
      currentStatus: resolvedStatus,
      medicalDocument: safeDocument,
      parentContacted: safeParentContacted,
      timeOfCall: safeParentContacted === 'Yes' ? String(timeOfCall || '').trim() : '',
      spokenTo: safeParentContacted === 'Yes' ? safeSpokenTo : '',
      parentAcknowledgment: safeAck,
      parentAcknowledgedAt: safeAck === 'Verified' ? new Date() : null,
      parentAcknowledgedBy: safeAck === 'Verified' ? safeSpokenTo || staffDisplay : '',
      studentEmail: student?.email || '',
      parentEmail: student?.parentEmail || '',
      gradeClass: resolvedGradeClass || derivedClassSection,
      section: resolvedSection,
      symptoms: descText ? `${safeCondition} — ${descText}` : safeCondition,
      treatmentGiven: [...safeFirstAid, medicationGiven ? `Med: ${medicationGiven}` : ''].filter(Boolean).join(', '),
      disposition: mappedDisposition,
      parentNotified: safeParentContacted === 'Yes' || urgentNotify,
      checkInAt: safeDate,
      checkOutAt: ['Returned to Class', 'Sent Home with Parents'].includes(resolvedStatus) ? new Date() : null,
      attendedBy: req.user?.name || 'Campus Nurse',
    });

    await logAudit({
      actor: req.user?.name || 'Campus Nurse',
      actorEmail: req.user?.email,
      actorRole: req.user?.role,
      action: 'LOG_INFIRMARY_VISIT',
      resource: `${visit.studentName} (${visit.specificCondition} • ${visit.severityLevel} • ${visit.currentStatus})`,
      req,
    });

    emitRealtimeEvent({
      event: 'health_updated',
      roles: [
        'NURSE',
        'PRINCIPAL',
        'INSTITUTION_ADMIN',
        'TEACHER',
        ...(student?.studentType === 'Hostel' ? ['WARDEN'] : []),
      ],
      emails: [visit.studentEmail, visit.parentEmail].filter(Boolean),
      institutionId: visit.institutionId || req.tenantId || req.user?.institutionId,
      data: {
        action: 'VISIT_LOGGED',
        visitId: visit._id,
        studentName: visit.studentName,
        currentStatus: visit.currentStatus,
        severityLevel: visit.severityLevel,
        urgent: urgentNotify,
      },
    });

    res.status(201).json({
      success: true,
      message: urgentNotify
        ? `Clinic incident recorded & urgent alert sent for ${visit.studentName}.`
        : `Clinic incident recorded for ${visit.studentName}.`,
      visit,
      data: visit,
    });
  } catch (err) {
    next(err);
  }
};

exports.updateInfirmaryVisit = async (req, res, next) => {
  try {
    const visit = await InfirmaryVisit.findById(req.params.id);
    if (!visit) return res.status(404).json({ success: false, message: 'Clinic incident record not found.' });

    const {
      studentId,
      studentName,
      classSection,
      gradeClass,
      section,
      rollNumber,
      incidentDateTime,
      locationOnCampus,
      reportedBy,
      incidentCategory,
      specificCondition,
      severityLevel,
      incidentDescription,
      firstAidProvided,
      medicationGiven,
      currentStatus,
      medicalDocument,
      removeDocument,
      parentContacted,
      timeOfCall,
      spokenTo,
      parentAcknowledgment,
      disposition,
    } = req.body;

    if (studentId || rollNumber) {
      const student = await resolveTargetStudent({ studentId, rollNumber, studentName });
      if (student) {
        visit.studentId = student._id;
        visit.studentEmail = student.email || visit.studentEmail;
        visit.parentEmail = student.parentEmail || visit.parentEmail;
        visit.gradeClass = student.gradeClass || visit.gradeClass;
        visit.section = student.section || visit.section;
      }
    }

    if (studentName !== undefined && String(studentName).trim()) visit.studentName = String(studentName).trim();
    if (classSection !== undefined) visit.classSection = String(classSection).trim();
    if (rollNumber !== undefined) visit.rollNumber = String(rollNumber).trim();
    if (incidentDateTime) {
      const parsed = new Date(incidentDateTime);
      if (!Number.isNaN(parsed.getTime())) {
        visit.incidentDateTime = parsed;
        visit.checkInAt = parsed;
      }
    }
    if (locationOnCampus && LOCATIONS.includes(locationOnCampus)) visit.locationOnCampus = locationOnCampus;
    if (reportedBy !== undefined) visit.reportedBy = String(reportedBy).trim();
    if (incidentCategory && INCIDENT_CATEGORIES.includes(incidentCategory)) visit.incidentCategory = incidentCategory;
    if (specificCondition && SPECIFIC_CONDITIONS.includes(specificCondition)) visit.specificCondition = specificCondition;
    if (severityLevel && SEVERITY_LEVELS.includes(severityLevel)) visit.severityLevel = severityLevel;
    if (incidentDescription !== undefined) visit.incidentDescription = String(incidentDescription).trim();

    if (Array.isArray(firstAidProvided)) {
      visit.firstAidProvided = firstAidProvided.filter((item) => FIRST_AID_OPTIONS.includes(item));
    }
    if (medicationGiven !== undefined) visit.medicationGiven = String(medicationGiven).trim();

    const nextStatus = STATUS_OPTIONS.includes(currentStatus)
      ? currentStatus
      : DISPOSITION_TO_STATUS[disposition] || null;
    if (nextStatus) {
      visit.currentStatus = nextStatus;
      visit.disposition = STATUS_TO_DISPOSITION[nextStatus] || visit.disposition;
      visit.checkOutAt = ['Returned to Class', 'Sent Home with Parents'].includes(nextStatus)
        ? new Date()
        : null;
    }

    if (removeDocument) {
      visit.medicalDocument = null;
    } else if (medicalDocument !== undefined) {
      const { document: safeDocument, error: docError } = sanitizeMedicalDocument(medicalDocument);
      if (docError) return res.status(400).json({ success: false, message: docError });
      if (safeDocument) visit.medicalDocument = safeDocument;
    }

    if (parentContacted === 'Yes' || parentContacted === 'No') {
      visit.parentContacted = parentContacted;
      if (parentContacted === 'No') {
        visit.timeOfCall = '';
        visit.spokenTo = '';
      }
    }
    if (timeOfCall !== undefined && visit.parentContacted === 'Yes') visit.timeOfCall = String(timeOfCall).trim();
    if (spokenTo !== undefined && SPOKEN_TO_OPTIONS.includes(spokenTo) && visit.parentContacted === 'Yes') {
      visit.spokenTo = spokenTo;
    }
    if (parentAcknowledgment === 'Pending' || parentAcknowledgment === 'Verified') {
      visit.parentAcknowledgment = parentAcknowledgment;
      visit.parentAcknowledgedAt = parentAcknowledgment === 'Verified' ? new Date() : null;
      visit.parentAcknowledgedBy =
        parentAcknowledgment === 'Verified' ? req.user?.name || visit.spokenTo || 'Clinic Staff' : '';
    }

    visit.symptoms = visit.incidentDescription
      ? `${visit.specificCondition} — ${visit.incidentDescription}`
      : visit.specificCondition;
    visit.treatmentGiven = [
      ...(visit.firstAidProvided || []),
      visit.medicationGiven ? `Med: ${visit.medicationGiven}` : '',
    ]
      .filter(Boolean)
      .join(', ');
    visit.parentNotified =
      visit.parentContacted === 'Yes' ||
      ['Sent Home with Parents', 'Hospitalized'].includes(visit.currentStatus);

    await visit.save();

    emitRealtimeEvent({
      event: 'health_updated',
      roles: ['NURSE', 'PRINCIPAL', 'INSTITUTION_ADMIN', 'TEACHER'],
      emails: [visit.studentEmail, visit.parentEmail].filter(Boolean),
      institutionId: visit.institutionId || req.tenantId || req.user?.institutionId,
      data: {
        action: 'VISIT_UPDATED',
        visitId: visit._id,
        currentStatus: visit.currentStatus,
        parentAcknowledgment: visit.parentAcknowledgment,
      },
    });

    res.status(200).json({ success: true, message: 'Clinic record updated in real time.', visit, data: visit });
  } catch (err) {
    next(err);
  }
};

exports.acknowledgeInfirmaryVisit = async (req, res, next) => {
  try {
    const visit = await InfirmaryVisit.findById(req.params.id);
    if (!visit) return res.status(404).json({ success: false, message: 'Clinic incident record not found.' });

    if (req.user?.role === 'PARENT') {
      const { student, awaitingApproval } = await resolveStudentForUser(req.user);
      if (!student || awaitingApproval) {
        return res.status(403).json({ success: false, message: 'Parent account is not verified for this student.' });
      }
      const sameStudent =
        (visit.studentId && String(visit.studentId) === String(student._id)) ||
        (visit.rollNumber && student.rollNo && String(visit.rollNumber) === String(student.rollNo)) ||
        (visit.parentEmail && String(visit.parentEmail).toLowerCase() === String(req.user.email || '').toLowerCase());
      if (!sameStudent) {
        return res.status(403).json({ success: false, message: 'You can only acknowledge clinic alerts for your own child.' });
      }
    }

    visit.parentAcknowledgment = 'Verified';
    visit.parentAcknowledgedAt = new Date();
    visit.parentAcknowledgedBy = req.user?.name || 'Parent';
    visit.parentNotified = true;
    await visit.save();

    emitRealtimeEvent({
      event: 'health_updated',
      roles: ['NURSE', 'PRINCIPAL', 'INSTITUTION_ADMIN'],
      emails: [visit.studentEmail, visit.parentEmail].filter(Boolean),
      institutionId: visit.institutionId || req.tenantId || req.user?.institutionId,
      data: {
        action: 'PARENT_ACKNOWLEDGED',
        visitId: visit._id,
        parentAcknowledgment: visit.parentAcknowledgment,
      },
    });

    res.status(200).json({
      success: true,
      message: 'Parent acknowledgment verified in real time.',
      visit,
      data: visit,
    });
  } catch (err) {
    next(err);
  }
};

exports.deleteInfirmaryVisit = async (req, res, next) => {
  try {
    const visit = await InfirmaryVisit.findById(req.params.id);
    if (!visit) return res.status(404).json({ success: false, message: 'Clinic incident record not found.' });

    const instId = visit.institutionId || req.tenantId || req.user?.institutionId;
    const emails = [visit.studentEmail, visit.parentEmail].filter(Boolean);
    await InfirmaryVisit.deleteOne({ _id: visit._id });

    emitRealtimeEvent({
      event: 'health_updated',
      roles: ['NURSE', 'PRINCIPAL', 'INSTITUTION_ADMIN'],
      emails,
      institutionId: instId,
      data: { action: 'VISIT_DELETED', visitId: req.params.id },
    });

    res.status(200).json({ success: true, message: 'Clinic incident record deleted.' });
  } catch (err) {
    next(err);
  }
};
