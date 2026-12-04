const FeeStructure = require('../models/FeeStructure');
const FeeInvoice = require('../models/FeeInvoice');
const FeePayment = require('../models/FeePayment');
const Scholarship = require('../models/Scholarship');
const Expense = require('../models/Expense');
const FeeRefund = require('../models/FeeRefund');
const FinanceNotification = require('../models/FinanceNotification');
const Student = require('../models/Student');
const Institution = require('../models/Institution');
const InstitutionSetting = require('../models/InstitutionSetting');
const { resolveStudentForUser, escapeRegex } = require('../utils/resolveStudentForUser');
const { buildInstitutionBranding, getTenantId } = require('../utils/tenantScope');
const { logAudit } = require('../utils/auditLogger');
const { emitRealtimeEvent } = require('../utils/realtimeEvents');

const loadTenantBranding = async (req) => {
  const tenantId = getTenantId(req);
  if (!tenantId) return buildInstitutionBranding(null, null);
  const [inst, setting] = await Promise.all([
    req.institution ? Promise.resolve(req.institution) : Institution.findById(tenantId),
    InstitutionSetting.findOne({ institutionId: tenantId }),
  ]);
  return buildInstitutionBranding(inst, setting);
};

// -------------------------------------------------------------
// 1. DASHBOARD STATS
// -------------------------------------------------------------
exports.getDashboardStats = async (req, res) => {
  try {

    // Sum of collections
    const payments = await FeePayment.find({ status: 'COMPLETED' });
    const totalCollected = payments.reduce((sum, p) => sum + (p.amountPaid || 0), 0);

    // Sum of dues & defaulters
    const invoices = await FeeInvoice.find();
    const totalDues = invoices.reduce((sum, i) => sum + (i.dueAmount || 0), 0);
    const defaultersCount = invoices.filter((i) => i.dueAmount > 0).length;

    // Sum of expenses
    const expenses = await Expense.find({ status: { $in: ['PAID', 'APPROVED'] } });
    const totalExpenses = expenses.reduce((sum, e) => sum + (e.amount || 0), 0);

    // Net balance
    const netBalance = totalCollected - totalExpenses;

    // Structure count
    const totalStructures = await FeeStructure.countDocuments({ isActive: true });

    // Recent 5 payments
    const recentPayments = await FeePayment.find().sort({ createdAt: -1 }).limit(5);

    // Recent 5 expenses
    const recentExpenses = await Expense.find().sort({ createdAt: -1 }).limit(5);

    // Pending refunds
    const pendingRefunds = await FeeRefund.countDocuments({ status: { $in: ['REQUESTED', 'APPROVED'] } });

    res.status(200).json({
      success: true,
      data: {
        stats: {
          totalCollected,
          totalDues,
          totalExpenses,
          netBalance,
          defaultersCount,
          totalInvoices: invoices.length,
          totalStructures,
          pendingRefunds,
          collectionEfficiency: invoices.length > 0
            ? Math.round((totalCollected / (totalCollected + totalDues || 1)) * 100)
            : 100,
        },
        recentPayments,
        recentExpenses,
      },
    });
  } catch (err) {
    console.error('getDashboardStats error:', err);
    res.status(500).json({ success: false, message: 'Server error loading finance stats', error: err.message });
  }
};

// -------------------------------------------------------------
// 2. STUDENT FEE MANAGEMENT (LEDGERS & INVOICES)
// -------------------------------------------------------------
exports.getStudentFees = async (req, res) => {
  try {
    if (!['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'ACCOUNTANT'].includes(req.user?.role)) {
      return res.status(403).json({ success: false, message: 'You are not authorized to view the institutional fee ledger.' });
    }
    const { gradeClass, status, search } = req.query;
    let query = {};

    if (gradeClass && gradeClass !== 'ALL') {
      query.gradeClass = gradeClass;
    }
    if (status && status !== 'ALL') {
      query.status = status;
    }
    if (search) {
      query.$or = [
        { studentName: { $regex: search, $options: 'i' } },
        { studentRoll: { $regex: search, $options: 'i' } },
        { invoiceNumber: { $regex: search, $options: 'i' } },
      ];
    }

    const invoices = await FeeInvoice.find(query).sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: invoices });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch student fees', error: err.message });
  }
};

exports.assignFeePlan = async (req, res) => {
  try {
    const { studentName, studentRoll, gradeClass, section, feeStructureName, totalAmount, discountAmount, dueDate, academicYear, breakdown } = req.body;

    const currentYear = new Date().getFullYear();
    let invSeq = (await FeeInvoice.countDocuments()) + 1;
    let invoiceNumber = `INV-${currentYear}-${String(invSeq).padStart(3, '0')}`;
    while (await FeeInvoice.exists({ invoiceNumber })) {
      invSeq += 1;
      invoiceNumber = `INV-${currentYear}-${String(invSeq).padStart(3, '0')}`;
    }

    const matchedStudent = studentRoll
      ? await Student.findOne({ rollNo: String(studentRoll).trim() }).lean().catch(() => null)
      : null;

    const total = Number(totalAmount) || 0;
    const discount = Number(discountAmount) || 0;
    const due = Math.max(0, total - discount);

    const invoice = new FeeInvoice({
      invoiceNumber,
      studentId: matchedStudent?._id || null,
      studentName: studentName || matchedStudent?.name,
      studentRoll: studentRoll || matchedStudent?.rollNo,
      gradeClass: gradeClass || matchedStudent?.gradeClass || '',
      section: section || matchedStudent?.section || '',
      feeStructureName: feeStructureName || 'Annual Standard Fee',
      academicYear: academicYear || `${currentYear}-${currentYear + 1}`,
      totalAmount: total,
      discountAmount: discount,
      paidAmount: 0,
      dueAmount: due,
      status: due === 0 ? 'PAID' : 'UNPAID',
      dueDate: dueDate || `${currentYear}-12-31`,
      breakdown: breakdown || [{ head: 'Tuition Fee', amount: total }],
      remarks: 'Assigned via fee management desk',
    });

    await invoice.save();
    emitRealtimeEvent({
      event: 'finance_updated',
      roles: ['ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'SUPER_ADMIN', 'ACCOUNTANT'],
      emails: matchedStudent?.email ? [matchedStudent.email, matchedStudent.parentEmail] : [],
      data: { invoiceNumber },
    });
    res.status(201).json({ success: true, message: `Fee plan assigned with invoice #${invoiceNumber}`, data: invoice });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to assign fee plan', error: err.message });
  }
};

// -------------------------------------------------------------
// 3. FEE STRUCTURE CRUD
// -------------------------------------------------------------
exports.getFeeStructures = async (req, res) => {
  try {
    const structures = await FeeStructure.find().sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: structures });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch fee structures', error: err.message });
  }
};

exports.createFeeStructure = async (req, res) => {
  try {
    const { name, academicYear, gradeClass, frequency, heads, dueDate, lateFinePerDay } = req.body;

    const parsedHeads = Array.isArray(heads) ? heads : [];
    const totalAmount = parsedHeads.reduce((sum, h) => sum + (Number(h.amount) || 0), 0);

    const currentYear = new Date().getFullYear();
    const structure = new FeeStructure({
      name,
      academicYear: academicYear || `${currentYear}-${currentYear + 1}`,
      gradeClass,
      frequency: frequency || 'ANNUAL',
      heads: parsedHeads,
      totalAmount,
      dueDate: dueDate || `${currentYear}-12-31`,
      lateFinePerDay: Number(lateFinePerDay) || 50,
      isActive: true,
    });

    await structure.save();
    await logAudit({
      actor: req.user?.name || 'Admin',
      actorEmail: req.user?.email,
      actorRole: req.user?.role || 'INSTITUTION_ADMIN',
      action: 'CREATE_FEE_STRUCTURE',
      resource: `${structure.name} (${structure.gradeClass} - ₹${totalAmount.toLocaleString()})`,
      req,
    });
    emitRealtimeEvent({
      event: 'finance_updated',
      roles: ['ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'SUPER_ADMIN', 'ACCOUNTANT', 'STUDENT', 'PARENT'],
      data: { structureId: structure._id, gradeClass: structure.gradeClass },
    });
    res.status(201).json({ success: true, message: 'Fee structure uploaded successfully!', data: structure });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to create fee structure', error: err.message });
  }
};

exports.deleteFeeStructure = async (req, res) => {
  try {
    await FeeStructure.findByIdAndDelete(req.params.id);
    res.status(200).json({ success: true, message: 'Fee structure deleted.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to delete fee structure', error: err.message });
  }
};

// -------------------------------------------------------------
// 4. FEE COLLECTION & PAYMENTS
// -------------------------------------------------------------
exports.collectPayment = async (req, res) => {
  try {
    const mongoose = require('mongoose');
    const { invoiceId, studentName, studentRoll, gradeClass, section, amountPaid, paymentMode, transactionReference, remarks, collectedBy } = req.body;

    const amount = Number(amountPaid);
    if (!Number.isFinite(amount) || amount < 1) {
      return res.status(400).json({ success: false, message: 'Valid payment amount is required.' });
    }
    if (!studentName || !studentRoll) {
      return res.status(400).json({ success: false, message: 'Student name and roll number are required.' });
    }
    const allowedPaymentModes = ['CASH', 'UPI / QR', 'BANK_TRANSFER', 'CHEQUE', 'CARD'];
    if (paymentMode && !allowedPaymentModes.includes(paymentMode)) {
      return res.status(400).json({ success: false, message: 'Select a supported payment mode.' });
    }

    const currentYear = new Date().getFullYear();
    // Generate collision-proof unique receipt number
    let seq = (await FeePayment.countDocuments()) + 1;
    let receiptNumber = `REC-${currentYear}-${String(seq).padStart(4, '0')}`;
    while (await FeePayment.exists({ receiptNumber })) {
      seq += 1;
      receiptNumber = `REC-${currentYear}-${String(seq).padStart(4, '0')}`;
    }

    if (invoiceId && !mongoose.Types.ObjectId.isValid(String(invoiceId))) {
      return res.status(400).json({ success: false, message: 'The selected invoice is invalid.' });
    }
    const validInvoiceId = invoiceId || null;
    const matchedStudent = await Student.findOne({ rollNo: String(studentRoll).trim() }).lean().catch(() => null);
    if (!matchedStudent) return res.status(404).json({ success: false, message: 'Student roll number is not enrolled in this institution.' });

    // Find existing invoice or auto-create a ledger invoice if none exists for direct collection
    let invoice = null;
    if (validInvoiceId) {
      invoice = await FeeInvoice.findById(validInvoiceId);
      if (!invoice) return res.status(404).json({ success: false, message: 'Fee invoice was not found in this institution.' });
      if (String(invoice.studentRoll).trim() !== String(matchedStudent.rollNo).trim()) {
        return res.status(400).json({ success: false, message: 'The selected invoice does not belong to this student.' });
      }
    } else {
      invoice = await FeeInvoice.findOne({ studentRoll: String(studentRoll).trim(), dueAmount: { $gt: 0 } }).sort({ dueDate: 1 });
    }

    if (!invoice) {
      let invSeq = (await FeeInvoice.countDocuments()) + 1;
      let invoiceNumber = `INV-${currentYear}-${String(invSeq).padStart(3, '0')}`;
      while (await FeeInvoice.exists({ invoiceNumber })) {
        invSeq += 1;
        invoiceNumber = `INV-${currentYear}-${String(invSeq).padStart(3, '0')}`;
      }
      invoice = new FeeInvoice({
        invoiceNumber,
        studentId: matchedStudent?._id || null,
        studentName: matchedStudent.name,
        studentRoll: matchedStudent.rollNo,
        gradeClass: matchedStudent.gradeClass || '',
        section: matchedStudent.section || '',
        feeStructureName: 'Counter Direct Fee Collection',
        academicYear: `${currentYear}-${currentYear + 1}`,
        totalAmount: amount,
        discountAmount: 0,
        paidAmount: amount,
        dueAmount: 0,
        status: 'PAID',
        dueDate: new Date().toISOString().split('T')[0],
        breakdown: [{ head: 'Fee Collection', amount }],
        remarks: remarks || 'Direct counter fee collection',
      });
      await invoice.save();
    } else {
      if (amount > Number(invoice.dueAmount || 0)) {
        return res.status(400).json({ success: false, message: 'Payment cannot exceed the remaining invoice balance.' });
      }
      invoice.paidAmount += amount;
      invoice.dueAmount = Math.max(0, invoice.totalAmount - (invoice.discountAmount || 0) - invoice.paidAmount);
      invoice.status = invoice.dueAmount === 0 ? 'PAID' : 'PARTIALLY_PAID';
      await invoice.save();
    }

    const payment = new FeePayment({
      receiptNumber,
      invoiceId: invoice._id,
      studentId: matchedStudent?._id || null,
      studentName: matchedStudent.name,
      studentRoll: matchedStudent.rollNo,
      gradeClass: matchedStudent.gradeClass || 'General',
      amountPaid: amount,
      paymentMode: paymentMode || 'CASH',
      transactionReference: transactionReference || 'Counter Cash Desk',
      paymentDate: new Date().toISOString().split('T')[0],
      collectedBy: collectedBy || req.user?.name || 'Cashier Desk',
      status: 'COMPLETED',
      remarks: remarks || 'Fee payment collected and receipt generated',
    });

    await payment.save();

    await logAudit({
      actor: collectedBy || req.user?.name || 'Cashier Desk',
      actorEmail: req.user?.email,
      actorRole: req.user?.role || 'ACCOUNTANT',
      action: 'COLLECT_FEE',
      resource: `${receiptNumber} (${studentName} - ₹${amount.toLocaleString('en-IN')})`,
      req,
    });

    emitRealtimeEvent({
      event: 'finance_updated',
      roles: ['ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'SUPER_ADMIN', 'ACCOUNTANT'],
      emails: matchedStudent?.email ? [matchedStudent.email, matchedStudent.parentEmail] : [],
      data: { receiptNumber },
    });

    res.status(201).json({
      success: true,
      message: `Payment of ₹${amount.toLocaleString('en-IN')} collected! Receipt #${receiptNumber} generated.`,
      data: payment,
      invoice,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to process fee collection', error: err.message });
  }
};

// -------------------------------------------------------------
// 5. FEE RECEIPTS
// -------------------------------------------------------------
exports.getReceipts = async (req, res) => {
  try {
    if (!['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'ACCOUNTANT'].includes(req.user?.role)) {
      return res.status(403).json({ success: false, message: 'You are not authorized to view the receipt register.' });
    }
    const { paymentMode, search } = req.query;
    let query = {};

    if (paymentMode && paymentMode !== 'ALL') {
      query.paymentMode = paymentMode;
    }
    if (search) {
      query.$or = [
        { receiptNumber: { $regex: search, $options: 'i' } },
        { studentName: { $regex: search, $options: 'i' } },
        { studentRoll: { $regex: search, $options: 'i' } },
        { transactionReference: { $regex: search, $options: 'i' } },
      ];
    }

    const [receipts, branding] = await Promise.all([
      FeePayment.find(query).sort({ createdAt: -1 }),
      loadTenantBranding(req),
    ]);
    res.status(200).json({ success: true, data: receipts, institution: branding });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch receipts', error: err.message });
  }
};

// Student / Approved Parent specific invoices & payment history
exports.getMyInvoices = async (req, res) => {
  try {
    const { student, awaitingApproval } = await resolveStudentForUser(req.user);

    if (req.user?.role === 'PARENT' && (awaitingApproval || !student)) {
      return res.status(200).json({
        success: true,
        awaitingApproval: true,
        student: null,
        invoices: [],
        payments: [],
        applicableStructure: null,
        feeSummary: { totalAssessed: 0, totalPaid: 0, totalPending: 0, status: 'PENDING_APPROVAL' },
      });
    }

    let invoices = [];
    let payments = [];
    let applicableStructure = null;

    if (student) {
      const orConditions = [{ studentId: student._id }];
      if (student.rollNo) orConditions.push({ studentRoll: String(student.rollNo).trim() });
      if (student.name) {
        orConditions.push({
          studentName: { $regex: `^${escapeRegex(student.name.trim())}$`, $options: 'i' },
        });
      }

      const [invList, payList, structures] = await Promise.all([
        FeeInvoice.find({ $or: orConditions }).sort({ createdAt: -1 }),
        FeePayment.find({ $or: orConditions, status: 'COMPLETED' }).sort({ createdAt: -1 }),
        student.gradeClass
          ? FeeStructure.find({
              isActive: true,
              gradeClass: { $regex: new RegExp(`^${escapeRegex(student.gradeClass.split('-')[0].trim())}`, 'i') },
            }).sort({ createdAt: -1 })
          : Promise.resolve([]),
      ]);

      invoices = invList;
      payments = payList;
      applicableStructure = structures[0] || null;
    }

    const paidFromInvoices = invoices.reduce((sum, inv) => sum + Number(inv.paidAmount || 0), 0);
    const paidFromPayments = payments.reduce((sum, p) => sum + Number(p.amountPaid || 0), 0);
    const totalPaid = Math.max(paidFromInvoices, paidFromPayments);

    let totalAssessed = invoices.reduce(
      (sum, inv) => sum + Math.max(0, Number(inv.totalAmount || 0) - Number(inv.discountAmount || 0)),
      0
    );
    let totalPending = invoices.reduce((sum, inv) => sum + Number(inv.dueAmount || 0), 0);

    // If student has an applicable class FeeStructure uploaded by Admin/Accountant but no individual invoice yet,
    // reflect that FeeStructure as totalAssessed so pending vs paid balance is visible for every student!
    if (invoices.length === 0 && applicableStructure) {
      totalAssessed = Number(applicableStructure.totalAmount || 0);
      totalPending = Math.max(0, totalAssessed - totalPaid);
    }

    const status =
      totalAssessed === 0 && totalPaid === 0
        ? 'NO_FEE_PLAN'
        : totalPending === 0
        ? 'PAID'
        : totalPaid > 0
        ? 'PARTIALLY_PAID'
        : 'UNPAID';

    const branding = await loadTenantBranding(req);
    res.status(200).json({
      success: true,
      awaitingApproval: false,
      student,
      invoices,
      payments,
      applicableStructure,
      institution: branding,
      feeSummary: {
        totalAssessed,
        totalPaid,
        totalPending,
        status,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to load student invoices', error: err.message });
  }
};

// -------------------------------------------------------------
// 6. PENDING & DUE FEES
// -------------------------------------------------------------
exports.getPendingDues = async (req, res) => {
  try {
    const { gradeClass, search } = req.query;
    let query = { dueAmount: { $gt: 0 } };

    if (gradeClass && gradeClass !== 'ALL') {
      query.gradeClass = gradeClass;
    }
    if (search && String(search).trim()) {
      const q = String(search).trim().replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&');
      query.$or = [
        { studentName: { $regex: q, $options: 'i' } },
        { studentRoll: { $regex: q, $options: 'i' } },
        { invoiceNumber: { $regex: q, $options: 'i' } },
      ];
    }

    const dues = await FeeInvoice.find(query).sort({ dueDate: 1 }).lean();
    const rolls = dues.map((d) => d.studentRoll).filter(Boolean);
    const matchedStudents = rolls.length > 0
      ? await Student.find({ rollNo: { $in: rolls } }).select('studentId rollNo email phone parentName gradeClass section').lean()
      : [];

    const stuMap = {};
    matchedStudents.forEach((s) => {
      if (s.rollNo) stuMap[String(s.rollNo).trim().toLowerCase()] = s;
    });

    const enrichedDues = dues.map((d) => {
      const stu = stuMap[String(d.studentRoll || '').trim().toLowerCase()];
      return {
        ...d,
        studentId: stu?.studentId || d.studentId || '',
        studentEmail: stu?.email || '',
        studentPhone: stu?.phone || '',
        parentName: stu?.parentName || '',
      };
    });

    res.status(200).json({ success: true, data: enrichedDues });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch pending dues', error: err.message });
  }
};

exports.sendDueReminder = async (req, res) => {
  try {
    const { studentName, studentRoll, dueAmount, dueDate } = req.body;

    const notif = new FinanceNotification({
      title: `Fee Due Notice: Outstanding ₹${Number(dueAmount).toLocaleString()} for ${studentName}`,
      message: `Dear Parent / Student (${studentRoll}), your current academic fee balance of ₹${Number(dueAmount).toLocaleString()} is due by ${dueDate || 'immediate clearance'}. Please pay at counter or online.`,
      type: 'FEE_REMINDER',
      targetAudience: 'FEE_DEFAULTERS',
      priority: 'HIGH',
      sentDate: new Date().toISOString().split('T')[0],
      sentBy: 'Accounts Counter Desk',
      status: 'SENT',
    });

    await notif.save();
    res.status(200).json({ success: true, message: `Due reminder broadcasted to ${studentName} (${studentRoll})!` });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to dispatch due reminder', error: err.message });
  }
};

// -------------------------------------------------------------
// 7. DISCOUNTS & SCHOLARSHIPS
// -------------------------------------------------------------
exports.getScholarships = async (req, res) => {
  try {
    const scholarships = await Scholarship.find().sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: scholarships });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch scholarships', error: err.message });
  }
};

exports.createScholarship = async (req, res) => {
  try {
    const { name, code, type, value, eligibilityCriteria, academicYear } = req.body;

    const curYear = new Date().getFullYear();
    const scholarship = new Scholarship({
      name,
      code: code || `SCH-${Date.now().toString().slice(-4)}`,
      type: type || 'PERCENTAGE',
      value: Number(value) || 0,
      eligibilityCriteria: eligibilityCriteria || 'Merit / Criteria based',
      academicYear: academicYear || `${curYear}-${curYear + 1}`,
      status: 'ACTIVE',
      recipients: [],
    });

    await scholarship.save();
    res.status(201).json({ success: true, message: 'Scholarship scheme established!', data: scholarship });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to create scholarship', error: err.message });
  }
};

exports.grantScholarship = async (req, res) => {
  try {
    const { scholarshipId, studentName, studentRoll, gradeClass, approvedBy } = req.body;

    const scholarship = await Scholarship.findById(scholarshipId);
    if (!scholarship) {
      return res.status(404).json({ success: false, message: 'Scholarship scheme not found.' });
    }

    scholarship.recipients.push({
      studentName,
      studentRoll,
      gradeClass,
      grantedDate: new Date().toISOString().split('T')[0],
      approvedBy: approvedBy || 'Accounts Scholarship Desk',
      status: 'ACTIVE',
    });

    await scholarship.save();

    // Auto apply discount to student invoice if found
    const invoice = await FeeInvoice.findOne({ studentRoll, dueAmount: { $gt: 0 } });
    if (invoice) {
      const discountVal = scholarship.type === 'PERCENTAGE'
        ? Math.round((invoice.totalAmount * scholarship.value) / 100)
        : Math.min(invoice.totalAmount, scholarship.value);

      invoice.discountAmount = (invoice.discountAmount || 0) + discountVal;
      invoice.dueAmount = Math.max(0, invoice.totalAmount - invoice.discountAmount - invoice.paidAmount);
      invoice.status = invoice.dueAmount === 0 ? 'PAID' : invoice.paidAmount > 0 ? 'PARTIALLY_PAID' : 'UNPAID';
      await invoice.save();
    }

    emitRealtimeEvent({
      event: 'finance_updated',
      roles: ['ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'SUPER_ADMIN', 'ACCOUNTANT'],
      data: { scholarshipId: scholarship._id },
    });

    res.status(200).json({
      success: true,
      message: `Scholarship "${scholarship.name}" granted to ${studentName}! Ledger automatically adjusted.`,
      data: scholarship,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to grant scholarship', error: err.message });
  }
};

// -------------------------------------------------------------
// 8. EXPENSES
// -------------------------------------------------------------
exports.getExpenses = async (req, res) => {
  try {
    const { category, status, search } = req.query;
    let query = {};

    if (category && category !== 'ALL') {
      query.category = category;
    }
    if (status && status !== 'ALL') {
      query.status = status;
    }
    if (search) {
      query.$or = [
        { voucherNumber: { $regex: search, $options: 'i' } },
        { title: { $regex: search, $options: 'i' } },
        { vendorName: { $regex: search, $options: 'i' } },
      ];
    }

    const expenses = await Expense.find(query).sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: expenses });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch expenses', error: err.message });
  }
};

exports.createExpense = async (req, res) => {
  try {
    const { category, title, amount, paymentMode, vendorName, paidDate, recordedBy, remarks } = req.body;

    const count = await Expense.countDocuments();
    const voucherNumber = `EXP-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;

    const expense = new Expense({
      voucherNumber,
      category: category || 'Campus Utilities',
      title,
      amount: Number(amount) || 0,
      paymentMode: paymentMode || 'BANK_TRANSFER',
      vendorName,
      paidDate: paidDate || new Date().toISOString().split('T')[0],
      recordedBy: recordedBy || 'Accounts Officer',
      status: 'PAID',
      remarks: remarks || '',
    });

    await expense.save();
    emitRealtimeEvent({
      event: 'finance_updated',
      roles: ['ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'SUPER_ADMIN', 'ACCOUNTANT'],
      data: { voucherNumber },
    });
    res.status(201).json({ success: true, message: `Expense recorded with voucher #${voucherNumber}!`, data: expense });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to record expense', error: err.message });
  }
};

exports.approveExpense = async (req, res) => {
  try {
    const expense = await Expense.findByIdAndUpdate(req.params.id, { status: 'APPROVED' }, { new: true });
    emitRealtimeEvent({
      event: 'finance_updated',
      roles: ['ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'SUPER_ADMIN', 'ACCOUNTANT'],
      data: { expenseId: req.params.id },
    });
    res.status(200).json({ success: true, message: 'Voucher approved.', data: expense });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to approve expense', error: err.message });
  }
};

// -------------------------------------------------------------
// 9. REFUND MANAGEMENT
// -------------------------------------------------------------
exports.getRefunds = async (req, res) => {
  try {
    const { status, refundType, search } = req.query;
    let query = {};

    if (status && status !== 'ALL') {
      query.status = status;
    }
    if (refundType && refundType !== 'ALL') {
      query.refundType = refundType;
    }
    if (search) {
      query.$or = [
        { refundNumber: { $regex: search, $options: 'i' } },
        { studentName: { $regex: search, $options: 'i' } },
        { studentRoll: { $regex: search, $options: 'i' } },
      ];
    }

    if (req.user?.role === 'STUDENT' || req.user?.role === 'PARENT') {
      const { student, awaitingApproval } = await resolveStudentForUser(req.user);
      if (!student || (req.user.role === 'PARENT' && awaitingApproval)) {
        return res.status(200).json({ success: true, data: [] });
      }
      query.studentRoll = student.rollNo || '__NO_ROLL__';
    } else if (!['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'ACCOUNTANT'].includes(req.user?.role)) {
      return res.status(403).json({ success: false, message: 'You are not authorized to view refund requests.' });
    }

    const refunds = await FeeRefund.find(query).sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: refunds });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch refunds', error: err.message });
  }
};

exports.createRefundRequest = async (req, res) => {
  try {
    let { studentName, studentRoll, gradeClass, refundType, amount, reason, paymentMode, accountDetails, remarks } = req.body;
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0 || !String(reason || '').trim()) {
      return res.status(400).json({ success: false, message: 'A positive refund amount and reason are required.' });
    }
    const allowedTypes = ['Caution Deposit Return', 'Excess Fee Refund', 'Admission Cancellation', 'Hostel Caution Deposit', 'Library Deposit Return'];
    const allowedModes = ['BANK_TRANSFER', 'CHEQUE', 'CASH', 'UPI'];
    if ((refundType && !allowedTypes.includes(refundType)) || (paymentMode && !allowedModes.includes(paymentMode))) {
      return res.status(400).json({ success: false, message: 'Select a supported refund type and payment mode.' });
    }
    if (req.user?.role === 'STUDENT' || req.user?.role === 'PARENT') {
      const { student, awaitingApproval } = await resolveStudentForUser(req.user);
      if (!student || (req.user.role === 'PARENT' && awaitingApproval)) {
        return res.status(403).json({ success: false, message: 'Your parent account must be approved and linked before requesting a refund.' });
      }
      studentName = student.name;
      studentRoll = student.rollNo;
      gradeClass = student.gradeClass;
      accountDetails = '';
    } else if (!['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'ACCOUNTANT'].includes(req.user?.role)) {
      return res.status(403).json({ success: false, message: 'You are not authorized to request a refund.' });
    }

    const count = await FeeRefund.countDocuments();
    const refundNumber = `REF-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;

    const refund = new FeeRefund({
      refundNumber,
      studentName,
      studentRoll,
      gradeClass: gradeClass || 'General',
      refundType: refundType || 'Caution Deposit Return',
      amount: numericAmount,
      reason,
      paymentMode: paymentMode || 'BANK_TRANSFER',
      accountDetails: accountDetails || '',
      status: 'REQUESTED',
      requestedDate: new Date().toISOString().split('T')[0],
      remarks: remarks || '',
    });

    await refund.save();
    res.status(201).json({ success: true, message: `Refund request #${refundNumber} logged for approval!`, data: refund });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to submit refund request', error: err.message });
  }
};

exports.processRefund = async (req, res) => {
  try {
    const { status, processedBy, remarks } = req.body;
    if (!['APPROVED', 'DISBURSED', 'REJECTED'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Select a supported refund decision.' });
    }
    const existingRefund = await FeeRefund.findById(req.params.id);
    if (!existingRefund) return res.status(404).json({ success: false, message: 'Refund request was not found.' });
    const allowedTransitions = {
      REQUESTED: ['APPROVED', 'REJECTED'],
      APPROVED: ['DISBURSED', 'REJECTED'],
    };
    if (!allowedTransitions[existingRefund.status]?.includes(status)) {
      return res.status(409).json({ success: false, message: `Refund cannot move from ${existingRefund.status} to ${status}.` });
    }
    const updateData = {
      status,
      processedBy: req.user?.name || processedBy || 'Accounts Desk',
    };
    if (status === 'DISBURSED') {
      updateData.disbursedDate = new Date().toISOString().split('T')[0];
    }
    if (remarks) updateData.remarks = remarks;

    const refund = await FeeRefund.findOneAndUpdate(
      { _id: existingRefund._id, status: existingRefund.status },
      updateData,
      { new: true, runValidators: true }
    );
    if (!refund) return res.status(409).json({ success: false, message: 'Refund request changed before this decision was saved.' });
    res.status(200).json({ success: true, message: `Refund marked as ${status}!`, data: refund });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to process refund', error: err.message });
  }
};

// -------------------------------------------------------------
// 10. FINANCIAL REPORTS
// -------------------------------------------------------------
exports.getFinancialReports = async (req, res) => {
  try {
    const [payments, expenses, invoices, scholarshipsCount, structuresCount, instSetting] = await Promise.all([
      FeePayment.find({ status: 'COMPLETED' }).sort({ createdAt: -1 }),
      Expense.find({ status: { $in: ['PAID', 'APPROVED'] } }).sort({ createdAt: -1 }),
      FeeInvoice.find(),
      Scholarship.countDocuments({ status: 'ACTIVE' }),
      FeeStructure.countDocuments({ isActive: true }),
      InstitutionSetting.findOne().lean().catch(() => null),
    ]);

    const totalIncome = payments.reduce((sum, p) => sum + (p.amountPaid || 0), 0);
    const totalExpenditure = expenses.reduce((sum, e) => sum + (e.amount || 0), 0);
    const totalDues = invoices.reduce((sum, i) => sum + (i.dueAmount || 0), 0);
    const netSurplus = totalIncome - totalExpenditure;

    // Live Monthly aggregation from actual payment & expense dates
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthBuckets = {};

    const addToBucket = (dateStr, fallbackDate, field, amt) => {
      const d = dateStr ? new Date(dateStr) : (fallbackDate ? new Date(fallbackDate) : new Date());
      const valid = !isNaN(d.getTime()) ? d : new Date();
      const key = `${valid.getFullYear()}-${String(valid.getMonth() + 1).padStart(2, '0')}`;
      const label = `${monthNames[valid.getMonth()]} ${valid.getFullYear()}`;
      if (!monthBuckets[key]) {
        monthBuckets[key] = { key, month: label, income: 0, expenses: 0, net: 0 };
      }
      monthBuckets[key][field] += amt || 0;
    };

    payments.forEach((p) => addToBucket(p.paymentDate, p.createdAt, 'income', p.amountPaid));
    expenses.forEach((e) => addToBucket(e.paidDate, e.createdAt, 'expenses', e.amount));

    const monthlySummary = Object.values(monthBuckets)
      .sort((a, b) => a.key.localeCompare(b.key))
      .map(({ month, income, expenses }) => ({
        month,
        income,
        expenses,
        net: income - expenses,
      }));

    // Expense breakdown by category
    const categoryBreakdown = {};
    expenses.forEach((e) => {
      const cat = e.category || 'Operational';
      categoryBreakdown[cat] = (categoryBreakdown[cat] || 0) + (e.amount || 0);
    });

    res.status(200).json({
      success: true,
      data: {
        institutionName: instSetting?.institutionName || 'Edu Sync AI Campus',
        academicYear: instSetting?.academicYear || `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`,
        summary: {
          totalIncome,
          totalExpenditure,
          totalDues,
          netSurplus,
          operatingMargin: totalIncome > 0 ? Math.round((netSurplus / totalIncome) * 100) : 0,
          totalScholarships: scholarshipsCount,
          activeFeeStructures: structuresCount,
          totalPaymentsCount: payments.length,
          totalExpensesCount: expenses.length,
        },
        monthlySummary,
        categoryBreakdown,
        recentPayments: payments.slice(0, 8),
        recentExpenses: expenses.slice(0, 8),
        totalInvoices: invoices.length,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to generate financial reports', error: err.message });
  }
};

// -------------------------------------------------------------
// 11. TRANSACTIONS & AUDIT HISTORY
// -------------------------------------------------------------
exports.getTransactionsAudit = async (req, res) => {
  try {
    const { type, search } = req.query;

    const [payments, expenses, refunds] = await Promise.all([
      FeePayment.find(),
      Expense.find(),
      FeeRefund.find(),
    ]);

    let transactions = [];

    // Credit transactions (Fee payments)
    payments.forEach((p) => {
      transactions.push({
        id: p._id,
        refNumber: p.receiptNumber,
        txnType: 'CREDIT',
        category: 'Fee Collection',
        entity: `${p.studentName} (${p.studentRoll})`,
        amount: p.amountPaid,
        mode: p.paymentMode,
        date: p.paymentDate,
        handler: p.collectedBy,
        status: p.status,
        remarks: p.remarks,
      });
    });

    // Debit transactions (Expenses)
    expenses.forEach((e) => {
      transactions.push({
        id: e._id,
        refNumber: e.voucherNumber,
        txnType: 'DEBIT',
        category: `Expense: ${e.category}`,
        entity: e.vendorName,
        amount: e.amount,
        mode: e.paymentMode,
        date: e.paidDate,
        handler: e.recordedBy,
        status: e.status,
        remarks: e.title,
      });
    });

    // Debit transactions (Refunds)
    refunds.forEach((r) => {
      transactions.push({
        id: r._id,
        refNumber: r.refundNumber,
        txnType: 'DEBIT',
        category: `Refund: ${r.refundType}`,
        entity: `${r.studentName} (${r.studentRoll})`,
        amount: r.amount,
        mode: r.paymentMode,
        date: r.disbursedDate || r.requestedDate,
        handler: r.processedBy,
        status: r.status,
        remarks: r.reason,
      });
    });

    // Sort descending by date
    transactions.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    if (type && type !== 'ALL') {
      transactions = transactions.filter((t) => t.txnType === type);
    }
    if (search) {
      const s = search.toLowerCase();
      transactions = transactions.filter(
        (t) =>
          t.refNumber.toLowerCase().includes(s) ||
          t.entity.toLowerCase().includes(s) ||
          t.category.toLowerCase().includes(s)
      );
    }

    res.status(200).json({ success: true, data: transactions });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch transaction audit log', error: err.message });
  }
};

exports.voidTransaction = async (req, res) => {
  try {
    const { refNumber, voidReason } = req.body;

    if (refNumber.startsWith('REC-')) {
      const payment = await FeePayment.findOneAndUpdate(
        { receiptNumber: refNumber },
        { status: 'VOIDED', remarks: `VOIDED: ${voidReason || 'Reversed by Accountant'}` },
        { new: true }
      );
      if (payment && payment.invoiceId) {
        const inv = await FeeInvoice.findById(payment.invoiceId);
        if (inv) {
          inv.paidAmount = Math.max(0, inv.paidAmount - payment.amountPaid);
          inv.dueAmount = Math.max(0, inv.totalAmount - inv.discountAmount - inv.paidAmount);
          inv.status = inv.dueAmount === 0 ? 'PAID' : inv.paidAmount > 0 ? 'PARTIALLY_PAID' : 'UNPAID';
          await inv.save();
        }
      }
      return res.status(200).json({ success: true, message: `Receipt ${refNumber} voided and invoice balance reversed.` });
    }

    if (refNumber.startsWith('EXP-')) {
      await Expense.findOneAndUpdate(
        { voucherNumber: refNumber },
        { status: 'CANCELLED', remarks: `CANCELLED: ${voidReason || 'Reversed by Accounts Desk'}` }
      );
      return res.status(200).json({ success: true, message: `Expense voucher ${refNumber} cancelled.` });
    }

    if (refNumber.startsWith('REF-')) {
      await FeeRefund.findOneAndUpdate(
        { refundNumber: refNumber },
        { status: 'REJECTED', remarks: `REJECTED: ${voidReason || 'Rejected by Accounts Desk'}` }
      );
      return res.status(200).json({ success: true, message: `Refund request ${refNumber} rejected.` });
    }

    res.status(400).json({ success: false, message: 'Unknown transaction type.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to void transaction', error: err.message });
  }
};

// -------------------------------------------------------------
// 12. NOTIFICATIONS
// -------------------------------------------------------------
exports.getNotifications = async (req, res) => {
  try {
    const notifications = await FinanceNotification.find().sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: notifications });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch finance circulars', error: err.message });
  }
};

exports.sendFinanceNotification = async (req, res) => {
  try {
    const { title, message, type, targetAudience, gradeClass, priority, sentBy } = req.body;

    const notif = new FinanceNotification({
      title,
      message,
      type: type || 'FEE_REMINDER',
      targetAudience: targetAudience || 'ALL_STUDENTS',
      gradeClass: gradeClass || 'ALL',
      priority: priority || 'NORMAL',
      sentDate: new Date().toISOString().split('T')[0],
      sentBy: sentBy || 'Accounts Office',
      status: 'SENT',
    });

    await notif.save();
    res.status(201).json({ success: true, message: 'Finance circular dispatched to students & parents!', data: notif });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to dispatch notice', error: err.message });
  }
};
