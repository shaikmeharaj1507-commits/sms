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
