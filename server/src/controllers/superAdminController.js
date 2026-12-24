const mongoose = require('mongoose');
const Institution = require('../models/Institution');
const Student = require('../models/Student');
const Teacher = require('../models/Teacher');
const AcademicClass = require('../models/AcademicClass');
const Subject = require('../models/Subject');
const Admission = require('../models/Admission');
const FeeInvoice = require('../models/FeeInvoice');
const FeePayment = require('../models/FeePayment');
const Expense = require('../models/Expense');
const PlatformSetting = require('../models/PlatformSetting');
const InstitutionSetting = require('../models/InstitutionSetting');
const { realtimeEmitter } = require('../utils/realtimeEvents');
const { logAudit } = require('../utils/auditLogger');

const OVERVIEW_IMAGE_DATA_URL_RE = /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i;
const OVERVIEW_IMAGE_HTTPS_RE = /^https:\/\/[^\s]+$/i;
const MAX_OVERVIEW_IMAGE_CHARS = 3500000;

const ensurePlatformSettingsDoc = async () => {
  let settings = await PlatformSetting.findOne();
  if (!settings) {
    settings = await PlatformSetting.create({});
  }
  return settings;
};

const syncLinkedInstitutionCampusImage = async (institutionId, imageUrl, meta) => {
  if (!institutionId || !mongoose.Types.ObjectId.isValid(String(institutionId))) return;
  const tid = new mongoose.Types.ObjectId(String(institutionId));
  await Promise.all([
    Institution.findByIdAndUpdate(tid, { $set: { campusImage: imageUrl, campusImageMeta: meta } }),
    InstitutionSetting.findOneAndUpdate(
      { institutionId: tid },
      { $set: { campusImage: imageUrl, campusImageMeta: meta } },
      { upsert: true }
    ),
  ]);
};

const buildInstitutionLookup = async (institutionId) => {
  const query =
    institutionId && institutionId !== 'ALL' && mongoose.Types.ObjectId.isValid(String(institutionId))
      ? { _id: new mongoose.Types.ObjectId(String(institutionId)) }
      : {};
  const institutions = await Institution.find(query).sort({ name: 1 }).lean();
  const allInstitutions = await Institution.find().select('_id name code type isActive').sort({ name: 1 }).lean();
  return { institutions, allInstitutions };
};

// 1. School-Wise Read-Only Students
exports.getSchoolWiseStudents = async (req, res, next) => {
  try {
    const { institutionId, search } = req.query;
    const { institutions, allInstitutions } = await buildInstitutionLookup(institutionId);
    const instIds = institutions.map((i) => i._id);

    const stuQuery = { institutionId: { $in: instIds } };
    if (search) {
      const s = String(search).trim();
      stuQuery.$or = [
        { name: { $regex: s, $options: 'i' } },
        { studentId: { $regex: s, $options: 'i' } },
        { email: { $regex: s, $options: 'i' } },
        { rollNo: { $regex: s, $options: 'i' } },
      ];
    }

    const students = await Student.find(stuQuery).sort({ gradeClass: 1, name: 1 }).lean();
    const byInst = new Map();
    institutions.forEach((i) => byInst.set(String(i._id), []));
    students.forEach((stu) => {
      const key = String(stu.institutionId || '');
      if (!byInst.has(key)) byInst.set(key, []);
      byInst.get(key).push(stu);
    });

    const groups = institutions.map((inst) => ({
      institution: { _id: inst._id, name: inst.name, code: inst.code, type: inst.type, isActive: inst.isActive },
      count: (byInst.get(String(inst._id)) || []).length,
      students: byInst.get(String(inst._id)) || [],
    }));

    res.status(200).json({
      success: true,
      readOnly: true,
      totalStudents: students.length,
      institutionsList: allInstitutions,
      groups,
    });
  } catch (err) {
    next(err);
  }
};

// 2. School-Wise Read-Only Faculty
exports.getSchoolWiseFaculty = async (req, res, next) => {
  try {
    const { institutionId, search } = req.query;
    const { institutions, allInstitutions } = await buildInstitutionLookup(institutionId);
    const instIds = institutions.map((i) => i._id);

    const tchQuery = { institutionId: { $in: instIds } };
    if (search) {
      const s = String(search).trim();
      tchQuery.$or = [
        { name: { $regex: s, $options: 'i' } },
        { teacherId: { $regex: s, $options: 'i' } },
        { email: { $regex: s, $options: 'i' } },
        { department: { $regex: s, $options: 'i' } },
      ];
    }

    const faculty = await Teacher.find(tchQuery).sort({ department: 1, name: 1 }).lean();
    const byInst = new Map();
    institutions.forEach((i) => byInst.set(String(i._id), []));
    faculty.forEach((f) => {
      const key = String(f.institutionId || '');
      if (!byInst.has(key)) byInst.set(key, []);
      byInst.get(key).push(f);
    });

    const groups = institutions.map((inst) => ({
      institution: { _id: inst._id, name: inst.name, code: inst.code, type: inst.type, isActive: inst.isActive },
      count: (byInst.get(String(inst._id)) || []).length,
      faculty: byInst.get(String(inst._id)) || [],
    }));

    res.status(200).json({
      success: true,
      readOnly: true,
      totalFaculty: faculty.length,
      institutionsList: allInstitutions,
      groups,
    });
  } catch (err) {
    next(err);
  }
};

// 3. School-Wise Read-Only Classes & Sections
exports.getSchoolWiseClasses = async (req, res, next) => {
  try {
    const { institutionId } = req.query;
    const { institutions, allInstitutions } = await buildInstitutionLookup(institutionId);
    const instIds = institutions.map((i) => i._id);

    const [classes, subjects] = await Promise.all([
      AcademicClass.find({ institutionId: { $in: instIds } }).sort({ name: 1, section: 1 }).lean(),
      Subject.find({ institutionId: { $in: instIds } }).sort({ name: 1 }).lean(),
    ]);

    const groups = institutions.map((inst) => {
      const key = String(inst._id);
      const instClasses = classes.filter((c) => String(c.institutionId || '') === key);
      const instSubjects = subjects.filter((s) => String(s.institutionId || '') === key);
      return {
        institution: { _id: inst._id, name: inst.name, code: inst.code, type: inst.type, isActive: inst.isActive },
        classCount: instClasses.length,
        subjectCount: instSubjects.length,
        classes: instClasses,
        subjects: instSubjects,
      };
    });

    res.status(200).json({
      success: true,
      readOnly: true,
      totalClasses: classes.length,
      institutionsList: allInstitutions,
      groups,
    });
  } catch (err) {
    next(err);
  }
};

// 4. School-Wise Read-Only Admissions (Admitted & Applicant Students)
exports.getSchoolWiseAdmissions = async (req, res, next) => {
  try {
    const { institutionId, status, search } = req.query;
    const { institutions, allInstitutions } = await buildInstitutionLookup(institutionId);
    const instIds = institutions.map((i) => i._id);

    const admQuery = { institutionId: { $in: instIds } };
    if (status && status !== 'ALL') {
      admQuery.status = status;
    }
    if (search) {
      const s = String(search).trim();
      admQuery.$or = [
        { applicantName: { $regex: s, $options: 'i' } },
        { applicationId: { $regex: s, $options: 'i' } },
        { email: { $regex: s, $options: 'i' } },
        { applyingForClass: { $regex: s, $options: 'i' } },
      ];
    }

    const admissions = await Admission.find(admQuery).sort({ createdAt: -1 }).lean();

    const groups = institutions.map((inst) => {
      const key = String(inst._id);
      const list = admissions.filter((a) => String(a.institutionId || '') === key);
      const admitted = list.filter((a) => ['OFFER_ACCEPTED', 'APPROVED', 'ENROLLED'].includes(String(a.status || '').toUpperCase()));
      return {
        institution: { _id: inst._id, name: inst.name, code: inst.code, type: inst.type, isActive: inst.isActive },
        totalApplications: list.length,
        admittedCount: admitted.length,
        admissions: list,
      };
    });

    res.status(200).json({
      success: true,
      readOnly: true,
      totalApplications: admissions.length,
      institutionsList: allInstitutions,
      groups,
    });
  } catch (err) {
    next(err);
  }
};

// 5. School-Wise Finance Summary, Profit/Loss Margins & Read-Only Ledger
exports.getSchoolWiseFinance = async (req, res, next) => {
  try {
    const { institutionId } = req.query;
    const { institutions, allInstitutions } = await buildInstitutionLookup(institutionId);
    const instIds = institutions.map((i) => i._id);

    const [invoices, payments, expenses] = await Promise.all([
      FeeInvoice.find({ institutionId: { $in: instIds } }).sort({ createdAt: -1 }).lean(),
      FeePayment.find({ institutionId: { $in: instIds }, status: 'COMPLETED' }).sort({ createdAt: -1 }).lean(),
      Expense.find({ institutionId: { $in: instIds }, status: { $in: ['PAID', 'APPROVED'] } }).sort({ createdAt: -1 }).lean(),
    ]);

    const schools = institutions.map((inst) => {
      const key = String(inst._id);
      const instInvoices = invoices.filter((i) => String(i.institutionId || '') === key);
      const instPayments = payments.filter((p) => String(p.institutionId || '') === key);
      const instExpenses = expenses.filter((e) => String(e.institutionId || '') === key);

      const totalCollected = instPayments.reduce((s, p) => s + (Number(p.amountPaid) || 0), 0);
      const totalDue = instInvoices.reduce((s, i) => s + (Number(i.dueAmount) || 0), 0);
      const totalInvoiced = instInvoices.reduce(
        (s, i) => s + Math.max(0, (Number(i.totalAmount) || 0) - (Number(i.discountAmount) || 0)),
        0
      );
      const totalExpenses = instExpenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
      const netProfitLoss = totalCollected - totalExpenses;
      const profitMarginPercent =
        totalCollected > 0
          ? Number(((netProfitLoss / totalCollected) * 100).toFixed(1))
          : totalExpenses > 0
          ? -100
          : 0;

      return {
        institutionId: inst._id,
        name: inst.name,
        code: inst.code,
        type: inst.type,
        isActive: inst.isActive,
        planName: inst.planName || inst.planCode || 'Standard',
        billingCycle: inst.billingCycle || 'MONTHLY',
        subscriptionPaid: Number(inst.amountPaid || 0),
        totalInvoiced,
        totalCollected,
        totalDue,
        totalExpenses,
        netProfitLoss,
        profitMarginPercent,
        status: netProfitLoss >= 0 ? 'PROFIT' : 'LOSS',
        paymentsCount: instPayments.length,
        invoicesCount: instInvoices.length,
        expensesCount: instExpenses.length,
        recentPayments: instPayments.slice(0, 25),
        recentInvoices: instInvoices.slice(0, 25),
        recentExpenses: instExpenses.slice(0, 25),
      };
    });

    const totals = schools.reduce(
      (acc, s) => {
        acc.totalCollected += s.totalCollected;
        acc.totalDue += s.totalDue;
        acc.totalExpenses += s.totalExpenses;
        acc.netProfitLoss += s.netProfitLoss;
        acc.subscriptionRevenue += s.subscriptionPaid;
        return acc;
      },
      { totalCollected: 0, totalDue: 0, totalExpenses: 0, netProfitLoss: 0, subscriptionRevenue: 0 }
    );

    res.status(200).json({
      success: true,
      readOnly: true,
      institutionsList: allInstitutions,
      totals,
      schools,
    });
  } catch (err) {
    next(err);
  }
};

// 6. Platform Super Admin Settings (strictly separated from any school's own settings)
exports.getPlatformSettings = async (req, res, next) => {
  try {
    let settings = await PlatformSetting.findOne();
    if (!settings) {
      settings = await PlatformSetting.create({});
    }
    res.status(200).json({ success: true, data: settings });
  } catch (err) {
    next(err);
  }
};

exports.updatePlatformSettings = async (req, res, next) => {
  try {
    const allowed = [
      'platformName',
      'platformTagline',
      'supportEmail',
      'supportPhone',
      'defaultCurrencySymbol',
      'requirePaymentBeforeActivation',
      'defaultGraceDays',
      'billingTermsNote',
    ];
    const patch = {};
    for (const k of allowed) {
      if (req.body[k] !== undefined) patch[k] = req.body[k];
    }

    let existing = await PlatformSetting.findOne();
    const settings = existing
      ? await PlatformSetting.findByIdAndUpdate(existing._id, { $set: patch }, { new: true, runValidators: true })
      : await PlatformSetting.create(patch);

    res.status(200).json({
      success: true,
      message: 'Platform Super Admin settings saved successfully!',
      data: settings,
    });
  } catch (err) {
    next(err);
  }
};

// 7. Super Admin-Only Main Overview School Campus Images Management
exports.getOverviewCampusImages = async (req, res, next) => {
  try {
    const [settings, institutions] = await Promise.all([
      ensurePlatformSettingsDoc(),
      Institution.find({ isActive: { $ne: false } }).select('_id name code').sort({ name: 1 }).lean(),
    ]);
    const images = [...(settings.overviewCampusImages || [])].sort(
      (a, b) => new Date(b.meta?.uploadedAt || 0).getTime() - new Date(a.meta?.uploadedAt || 0).getTime()
    );
    const activeImage = images.find((img) => img.isActiveOnOverview) || null;
    res.status(200).json({
      success: true,
      images,
      activeImage,
      institutions,
    });
  } catch (err) {
    next(err);
  }
};

exports.uploadOverviewCampusImage = async (req, res, next) => {
  try {
    const { imageUrl, schoolName, schoolCode, institutionId, meta, setActive = true } = req.body || {};
    const raw = String(imageUrl || '').trim();
    if (!raw) {
      return res.status(400).json({ success: false, message: 'School image payload is required.' });
    }
    if (raw.length > MAX_OVERVIEW_IMAGE_CHARS) {
      return res.status(400).json({
        success: false,
        message: 'Image is too large. Please upload a PNG, JPG, JPEG, or WEBP file under 2.5 MB.',
      });
    }
    if (!OVERVIEW_IMAGE_DATA_URL_RE.test(raw) && !OVERVIEW_IMAGE_HTTPS_RE.test(raw)) {
      return res.status(400).json({
        success: false,
        message: 'Unsupported image format. Only PNG, JPG, JPEG, and WEBP images are allowed.',
      });
    }

    let linkedInst = null;
    if (institutionId && mongoose.Types.ObjectId.isValid(String(institutionId))) {
      linkedInst = await Institution.findById(institutionId).select('_id name code').lean();
    }

    const cleanSchoolName = String(schoolName || linkedInst?.name || 'Edu Sync AI Showcase Campus').trim().slice(0, 140);
    const cleanSchoolCode = String(schoolCode || linkedInst?.code || '').trim().toUpperCase().slice(0, 40);

    const sanitizedMeta = {
      fileName: String(meta?.fileName || 'campus-photo').slice(0, 180),
      mimeType: String(meta?.mimeType || 'image/jpeg').slice(0, 64),
      sizeBytes: Number(meta?.sizeBytes) || raw.length,
      width: Number(meta?.width) || 0,
      height: Number(meta?.height) || 0,
      uploadedAt: new Date(),
      uploadedBy: req.user?.name || req.user?.email || 'Super Admin',
    };

    const settings = await ensurePlatformSettingsDoc();
    if (setActive) {
      settings.overviewCampusImages.forEach((entry) => {
        entry.isActiveOnOverview = false;
      });
    }

    settings.overviewCampusImages.push({
      schoolName: cleanSchoolName,
      schoolCode: cleanSchoolCode,
      institutionId: linkedInst?._id || null,
      imageUrl: raw,
      meta: sanitizedMeta,
      isActiveOnOverview: Boolean(setActive),
    });

    await settings.save();

    if (linkedInst?._id) {
      await syncLinkedInstitutionCampusImage(linkedInst._id, raw, sanitizedMeta);
    }

    await logAudit({
      actor: req.user?.name || 'Super Admin',
      actorEmail: req.user?.email,
      actorRole: 'SUPER_ADMIN',
      action: 'UPLOAD_OVERVIEW_CAMPUS_IMAGE',
      resource: `${cleanSchoolName}${cleanSchoolCode ? ` (${cleanSchoolCode})` : ''} • ${sanitizedMeta.fileName}`,
      institutionId: linkedInst?._id || null,
      req,
    }).catch(() => {});

    realtimeEmitter.emit('overview_campus_updated', {
      event: 'overview_campus_updated',
      action: 'UPLOADED',
      timestamp: Date.now(),
    });

    const images = [...settings.overviewCampusImages].sort(
      (a, b) => new Date(b.meta?.uploadedAt || 0).getTime() - new Date(a.meta?.uploadedAt || 0).getTime()
    );
    res.status(201).json({
      success: true,
      message: setActive
        ? 'School image uploaded and displayed on the Main Overview Page!'
        : 'School image uploaded to Super Admin library.',
      images,
      activeImage: images.find((img) => img.isActiveOnOverview) || null,
    });
  } catch (err) {
    next(err);
  }
};

exports.updateOverviewCampusImage = async (req, res, next) => {
  try {
    const { imageId } = req.params;
    const { imageUrl, schoolName, schoolCode, institutionId, meta, setActive } = req.body || {};
    const settings = await ensurePlatformSettingsDoc();
    const target = settings.overviewCampusImages.id(imageId);
    if (!target) {
      return res.status(404).json({ success: false, message: 'Overview campus image entry not found.' });
    }

    if (imageUrl !== undefined && String(imageUrl).trim() !== '') {
      const raw = String(imageUrl).trim();
      if (raw.length > MAX_OVERVIEW_IMAGE_CHARS) {
        return res.status(400).json({
          success: false,
          message: 'Image is too large. Please upload an image under 2.5 MB.',
        });
      }
      if (!OVERVIEW_IMAGE_DATA_URL_RE.test(raw) && !OVERVIEW_IMAGE_HTTPS_RE.test(raw)) {
        return res.status(400).json({
          success: false,
          message: 'Unsupported image format. Only PNG, JPG, JPEG, and WEBP images are allowed.',
        });
      }
      target.imageUrl = raw;
      target.meta = {
        fileName: String(meta?.fileName || target.meta?.fileName || 'campus-photo').slice(0, 180),
        mimeType: String(meta?.mimeType || target.meta?.mimeType || 'image/jpeg').slice(0, 64),
        sizeBytes: Number(meta?.sizeBytes) || raw.length,
        width: Number(meta?.width) || 0,
        height: Number(meta?.height) || 0,
        uploadedAt: new Date(),
        uploadedBy: req.user?.name || req.user?.email || 'Super Admin',
      };
    }

    if (institutionId !== undefined) {
      if (institutionId && mongoose.Types.ObjectId.isValid(String(institutionId))) {
        const linkedInst = await Institution.findById(institutionId).select('_id name code').lean();
        target.institutionId = linkedInst?._id || null;
        if (!schoolName && linkedInst?.name) target.schoolName = linkedInst.name;
        if (!schoolCode && linkedInst?.code) target.schoolCode = linkedInst.code;
      } else {
        target.institutionId = null;
      }
    }

    if (schoolName !== undefined) {
      target.schoolName = String(schoolName).trim().slice(0, 140) || target.schoolName;
    }
    if (schoolCode !== undefined) {
      target.schoolCode = String(schoolCode).trim().toUpperCase().slice(0, 40);
    }
    if (setActive === true) {
      settings.overviewCampusImages.forEach((entry) => {
        entry.isActiveOnOverview = String(entry._id) === String(target._id);
      });
    } else if (setActive === false) {
      target.isActiveOnOverview = false;
    }

    await settings.save();

    if (target.institutionId) {
      await syncLinkedInstitutionCampusImage(target.institutionId, target.imageUrl, target.meta);
    }

    await logAudit({
      actor: req.user?.name || 'Super Admin',
      actorEmail: req.user?.email,
      actorRole: 'SUPER_ADMIN',
      action: 'EDIT_OVERVIEW_CAMPUS_IMAGE',
      resource: `${target.schoolName}${target.schoolCode ? ` (${target.schoolCode})` : ''}`,
      institutionId: target.institutionId || null,
      req,
    }).catch(() => {});

    realtimeEmitter.emit('overview_campus_updated', {
      event: 'overview_campus_updated',
      action: 'UPDATED',
      timestamp: Date.now(),
    });

    const images = [...settings.overviewCampusImages].sort(
      (a, b) => new Date(b.meta?.uploadedAt || 0).getTime() - new Date(a.meta?.uploadedAt || 0).getTime()
    );
    res.status(200).json({
      success: true,
      message: 'Overview campus image updated successfully!',
      images,
      activeImage: images.find((img) => img.isActiveOnOverview) || null,
    });
  } catch (err) {
    next(err);
  }
};

exports.selectOverviewCampusImage = async (req, res, next) => {
  try {
    const { imageId } = req.params;
    const settings = await ensurePlatformSettingsDoc();
    const target = settings.overviewCampusImages.id(imageId);
    if (!target) {
      return res.status(404).json({ success: false, message: 'Overview campus image entry not found.' });
    }

    settings.overviewCampusImages.forEach((entry) => {
      entry.isActiveOnOverview = String(entry._id) === String(target._id);
    });
    await settings.save();

    realtimeEmitter.emit('overview_campus_updated', {
      event: 'overview_campus_updated',
      action: 'SELECTED',
      timestamp: Date.now(),
    });

    const images = [...settings.overviewCampusImages].sort(
      (a, b) => new Date(b.meta?.uploadedAt || 0).getTime() - new Date(a.meta?.uploadedAt || 0).getTime()
    );
    res.status(200).json({
      success: true,
      message: `Selected "${target.schoolName}" image for Main Overview Page!`,
      images,
      activeImage: target,
    });
  } catch (err) {
    next(err);
  }
};

exports.deleteOverviewCampusImage = async (req, res, next) => {
  try {
    const { imageId } = req.params;
    const settings = await ensurePlatformSettingsDoc();
    const target = settings.overviewCampusImages.id(imageId);
    if (!target) {
      return res.status(404).json({ success: false, message: 'Overview campus image entry not found.' });
    }

    const linkedId = target.institutionId;
    const wasActive = Boolean(target.isActiveOnOverview);
    settings.overviewCampusImages.pull({ _id: target._id });

    if (wasActive && settings.overviewCampusImages.length > 0) {
      // Keep overview non-empty if another image exists, or leave default cleanly if removed
      settings.overviewCampusImages[0].isActiveOnOverview = false;
    }
    await settings.save();

    if (linkedId) {
      await syncLinkedInstitutionCampusImage(linkedId, '', {
        fileName: '',
        mimeType: '',
        sizeBytes: 0,
        width: 0,
        height: 0,
        uploadedAt: null,
        uploadedBy: '',
      });
    }

    realtimeEmitter.emit('overview_campus_updated', {
      event: 'overview_campus_updated',
      action: 'DELETED',
      timestamp: Date.now(),
    });

    const images = [...settings.overviewCampusImages].sort(
      (a, b) => new Date(b.meta?.uploadedAt || 0).getTime() - new Date(a.meta?.uploadedAt || 0).getTime()
    );
    res.status(200).json({
      success: true,
      message: 'School overview image removed.',
      images,
      activeImage: images.find((img) => img.isActiveOnOverview) || null,
    });
  } catch (err) {
    next(err);
  }
};
