const Admission = require('../models/Admission');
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
    const { status } = req.body;
    const valid = ['UNDER_REVIEW', 'INTERVIEW_SCHEDULED', 'OFFER_ACCEPTED', 'REJECTED'];
    if (!valid.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid admission status.' });
    }

    const app = await Admission.findByIdAndUpdate(req.params.id, { status }, { new: true });
    if (!app) return res.status(404).json({ success: false, message: 'Admission application not found.' });

    await logAudit({
      actor: req.user?.name || 'Admin',
      actorEmail: req.user?.email,
      actorRole: req.user?.role,
      action: 'UPDATE_ADMISSION_STATUS',
      resource: `${app.applicationId} -> ${status}`,
      req,
    });

    res.status(200).json({ success: true, message: `Application status updated to ${status}`, data: app });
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
