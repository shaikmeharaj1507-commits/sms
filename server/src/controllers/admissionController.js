const Admission = require('../models/Admission');
const Student = require('../models/Student');
const { logAudit } = require('../utils/auditLogger');

exports.getAdmissions = async (req, res, next) => {
  try {
    const applications = await Admission.find().sort({ createdAt: -1 });
    const stats = {
      total: applications.length,
      accepted: applications.filter((a) => a.status === 'OFFER_ACCEPTED').length,
      interviews: applications.filter((a) => a.status === 'INTERVIEW_SCHEDULED').length,
      underReview: applications.filter((a) => a.status === 'UNDER_REVIEW').length,
    };
    res.status(200).json({ success: true, count: applications.length, stats, data: applications, applications });
  } catch (err) {
    next(err);
  }
};

exports.createAdmission = async (req, res, next) => {
  try {
    const {
      applicantName,
      dob,
      gender,
      applyingFor,
      previousSchool,
      previousMarks,
      entranceScore,
      parentName,
      parentEmail,
      parentPhone,
      address,
    } = req.body;

    if (!applicantName || !applyingFor || !previousSchool || !parentName || !parentEmail || !parentPhone) {
      return res.status(400).json({ success: false, message: 'All required applicant and guardian fields must be completed.' });
    }

    const count = await Admission.countDocuments();
    const applicationId = `ADM-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;

    const application = await Admission.create({
      applicationId,
      applicantName: applicantName.trim(),
      dob: dob || '',
      gender: gender || 'Male',
      applyingFor,
      previousSchool: previousSchool.trim(),
      previousMarks: previousMarks || '',
      entranceScore: entranceScore || (previousMarks ? `${previousMarks}` : 'Pending'),
      parentName: parentName.trim(),
      parentEmail: parentEmail.trim().toLowerCase(),
      parentPhone: parentPhone.trim(),
      address: address || '',
      appliedDate: new Date().toISOString().split('T')[0],
      status: 'UNDER_REVIEW',
    });

    await logAudit({
      actor: req.user?.name || parentName,
      actorEmail: req.user?.email || parentEmail,
      actorRole: req.user?.role || 'APPLICANT',
      action: 'SUBMIT_ADMISSION',
      resource: `${application.applicationId} (${application.applicantName})`,
      req,
    });

    res.status(201).json({
      success: true,
      message: `Application submitted successfully with ID ${applicationId}!`,
      data: application,
    });
  } catch (err) {
    next(err);
  }
};

exports.updateAdmissionStatus = async (req, res, next) => {
  try {
    const { status, interviewDate, interviewTime, interviewMode, interviewNotes } = req.body;
    const valid = ['UNDER_REVIEW', 'INTERVIEW_SCHEDULED', 'OFFER_ACCEPTED', 'REJECTED'];
    if (!valid.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid admission status.' });
    }

    const existingApp = await Admission.findById(req.params.id);
    if (!existingApp) {
      return res.status(404).json({ success: false, message: 'Admission application not found.' });
    }

    existingApp.status = status;
    if (status === 'INTERVIEW_SCHEDULED') {
      existingApp.interviewDate = interviewDate || new Date().toISOString().split('T')[0];
      existingApp.interviewTime = interviewTime || '10:30 AM';
      existingApp.interviewMode = interviewMode || 'Campus Admissions Office';
      existingApp.interviewNotes = interviewNotes || 'Admissions assessment & parent interaction';
    }

    let enrolledStudent = null;
    if (status === 'OFFER_ACCEPTED' && !existingApp.enrolledStudentId) {
      const cleanName = String(existingApp.applicantName || '').trim();
      const baseSlug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/(^\.|\.$)/g, '') || 'student';
      let candidateEmail = `${baseSlug}@student.edu`;
      const emailTaken = await Student.findOne({ email: candidateEmail });
      if (emailTaken) {
        candidateEmail = `${baseSlug}.${existingApp.applicationId.toLowerCase()}@student.edu`;
      }

      const count = await Student.countDocuments();
      let rollNum = 1040 + count;
      while (await Student.exists({ rollNo: String(rollNum) })) {
        rollNum += 1;
      }

      enrolledStudent = await Student.create({
        studentId: `STU-${1001 + count}-${Date.now().toString().slice(-3)}`,
        name: cleanName,
        email: candidateEmail,
        rollNo: String(rollNum),
        gradeClass: existingApp.applyingFor || 'Grade 10',
        section: 'A',
        parentName: existingApp.parentName || 'Not specified',
        phone: existingApp.parentPhone || '',
        address: existingApp.address || '',
        studentType: 'Day Scholar',
        status: 'Active',
      });
      existingApp.enrolledStudentId = enrolledStudent._id;
    }

    await existingApp.save();

    await logAudit({
      actor: req.user?.name || 'Admin',
      actorEmail: req.user?.email,
      actorRole: req.user?.role,
      action: status === 'OFFER_ACCEPTED' ? 'ENROLL_ADMISSION_STUDENT' : 'UPDATE_ADMISSION_STATUS',
      resource: `${existingApp.applicationId} -> ${status}${enrolledStudent ? ` (Roll ${enrolledStudent.rollNo})` : ''}`,
      req,
    });

    const msg =
      status === 'INTERVIEW_SCHEDULED'
        ? `Interview scheduled for ${existingApp.applicantName} on ${existingApp.interviewDate} at ${existingApp.interviewTime}`
        : status === 'OFFER_ACCEPTED'
        ? `${existingApp.applicantName} accepted & enrolled${enrolledStudent ? ` (Roll #${enrolledStudent.rollNo})` : ''}!`
        : `Application status updated to ${status}`;

    res.status(200).json({ success: true, message: msg, data: existingApp, enrolledStudent });
  } catch (err) {
    next(err);
  }
};

exports.deleteAdmission = async (req, res, next) => {
  try {
    const app = await Admission.findByIdAndDelete(req.params.id);
    if (!app) return res.status(404).json({ success: false, message: 'Admission application not found.' });
    res.status(200).json({ success: true, message: 'Admission application deleted.' });
  } catch (err) {
    next(err);
  }
};
