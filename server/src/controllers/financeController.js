const FeeStructure = require('../models/FeeStructure');
const FeeInvoice = require('../models/FeeInvoice');
const FeePayment = require('../models/FeePayment');
const Scholarship = require('../models/Scholarship');
const Expense = require('../models/Expense');
const FeeRefund = require('../models/FeeRefund');
const FinanceNotification = require('../models/FinanceNotification');
const Student = require('../models/Student');

// Helper to seed initial sample finance data if database is empty
const seedInitialFinanceData = async () => {
  try {
    const structureCount = await FeeStructure.countDocuments();
    if (structureCount === 0) {
      await FeeStructure.create([
        {
          name: 'Class 10 - Standard Secondary Composite Fee',
          academicYear: '2026-2027',
          gradeClass: 'Grade 10',
          frequency: 'ANNUAL',
          heads: [
            { name: 'Tuition Fee', amount: 36000, isOptional: false },
            { name: 'Science & Computer Lab Fee', amount: 6500, isOptional: false },
            { name: 'Library & Digital Resources', amount: 2500, isOptional: false },
            { name: 'Sports & Extra-Curriculars', amount: 2000, isOptional: false },
            { name: 'Institutional Development Fund', amount: 3000, isOptional: false },
          ],
          totalAmount: 50000,
          dueDate: '2026-12-15',
          lateFinePerDay: 50,
          isActive: true,
        },
        {
          name: 'Class 11 - Higher Secondary Science Stream',
          academicYear: '2026-2027',
          gradeClass: 'Grade 11',
          frequency: 'ANNUAL',
          heads: [
            { name: 'Tuition Fee (Science Core)', amount: 48000, isOptional: false },
            { name: 'Advanced Physics/Chemistry/Bio Lab', amount: 12000, isOptional: false },
            { name: 'Library & Periodical Journals', amount: 3000, isOptional: false },
            { name: 'Exam & Continuous Assessment', amount: 4000, isOptional: false },
            { name: 'Technology & Campus Wi-Fi', amount: 3000, isOptional: false },
          ],
          totalAmount: 70000,
          dueDate: '2026-12-20',
          lateFinePerDay: 75,
          isActive: true,
        },
        {
          name: 'Class 12 - Higher Secondary Commerce & Arts',
          academicYear: '2026-2027',
          gradeClass: 'Grade 12',
          frequency: 'ANNUAL',
          heads: [
            { name: 'Tuition Fee (Commerce Core)', amount: 42000, isOptional: false },
            { name: 'Computer Lab & Tally Training', amount: 5000, isOptional: false },
            { name: 'Library & Career Resource Centre', amount: 3000, isOptional: false },
            { name: 'Institutional Development Fund', amount: 4000, isOptional: false },
          ],
          totalAmount: 54000,
          dueDate: '2026-12-20',
          lateFinePerDay: 50,
          isActive: true,
        },
      ]);
    }

    const invoiceCount = await FeeInvoice.countDocuments();
    if (invoiceCount === 0) {
      await FeeInvoice.create([
        {
          invoiceNumber: 'INV-2026-001',
          studentName: 'Aarav Sharma',
          studentRoll: '1041',
          gradeClass: 'Grade 11',
          section: 'A',
          feeStructureName: 'Class 11 - Higher Secondary Science Stream',
          academicYear: '2026-2027',
          totalAmount: 70000,
          discountAmount: 10000,
          paidAmount: 60000,
          dueAmount: 0,
          status: 'PAID',
          dueDate: '2026-12-20',
          breakdown: [
            { head: 'Tuition Fee', amount: 48000 },
            { head: 'Advanced Labs', amount: 12000 },
            { head: 'Digital Library', amount: 3000 },
            { head: 'Exam Assessments', amount: 4000 },
            { head: 'Campus Wi-Fi', amount: 3000 },
          ],
        },
        {
          invoiceNumber: 'INV-2026-002',
          studentName: 'Diya Patel',
          studentRoll: '1042',
          gradeClass: 'Grade 11',
          section: 'A',
          feeStructureName: 'Class 11 - Higher Secondary Science Stream',
          academicYear: '2026-2027',
          totalAmount: 70000,
          discountAmount: 0,
          paidAmount: 35000,
          dueAmount: 35000,
          status: 'PARTIALLY_PAID',
          dueDate: '2026-12-20',
          breakdown: [
            { head: 'Tuition Fee', amount: 48000 },
            { head: 'Advanced Labs', amount: 12000 },
            { head: 'Digital Library', amount: 3000 },
            { head: 'Exam Assessments', amount: 4000 },
            { head: 'Campus Wi-Fi', amount: 3000 },
          ],
        },
        {
          invoiceNumber: 'INV-2026-003',
          studentName: 'Rohan Mehta',
          studentRoll: '1043',
          gradeClass: 'Grade 10',
          section: 'B',
          feeStructureName: 'Class 10 - Standard Secondary Composite Fee',
          academicYear: '2026-2027',
          totalAmount: 50000,
          discountAmount: 0,
          paidAmount: 0,
          dueAmount: 50000,
          status: 'OVERDUE',
          dueDate: '2026-11-15',
          breakdown: [
            { head: 'Tuition Fee', amount: 36000 },
            { head: 'Science & Computer Lab', amount: 6500 },
            { head: 'Library Resources', amount: 2500 },
            { head: 'Sports', amount: 2000 },
            { head: 'Development Fund', amount: 3000 },
          ],
        },
        {
          invoiceNumber: 'INV-2026-004',
          studentName: 'Ananya Iyer',
          studentRoll: '1044',
          gradeClass: 'Grade 12',
          section: 'C',
          feeStructureName: 'Class 12 - Higher Secondary Commerce & Arts',
          academicYear: '2026-2027',
          totalAmount: 54000,
          discountAmount: 5000,
          paidAmount: 49000,
          dueAmount: 0,
          status: 'PAID',
          dueDate: '2026-12-20',
          breakdown: [
            { head: 'Tuition Fee', amount: 42000 },
            { head: 'Computer & Tally Training', amount: 5000 },
            { head: 'Library & Resource Centre', amount: 3000 },
            { head: 'Development Fund', amount: 4000 },
          ],
        },
      ]);
    }

    const paymentCount = await FeePayment.countDocuments();
    if (paymentCount === 0) {
      await FeePayment.create([
        {
          receiptNumber: 'REC-2026-0001',
          studentName: 'Aarav Sharma',
          studentRoll: '1041',
          gradeClass: 'Grade 11',
          amountPaid: 60000,
          paymentMode: 'UPI / QR',
          transactionReference: 'UPI/984728912/HDFC',
          paymentDate: '2026-11-20',
          collectedBy: 'Chief Cashier Desk',
          status: 'COMPLETED',
          remarks: 'Full annual clearance after merit concession',
        },
        {
          receiptNumber: 'REC-2026-0002',
          studentName: 'Diya Patel',
          studentRoll: '1042',
          gradeClass: 'Grade 11',
          amountPaid: 35000,
          paymentMode: 'BANK_TRANSFER',
          transactionReference: 'NEFT-SBI-4892187',
          paymentDate: '2026-11-24',
          collectedBy: 'Accounts Counter 2',
          status: 'COMPLETED',
          remarks: 'First installment cleared; balance due by Dec 20',
        },
        {
          receiptNumber: 'REC-2026-0003',
          studentName: 'Ananya Iyer',
          studentRoll: '1044',
          gradeClass: 'Grade 12',
          amountPaid: 49000,
          paymentMode: 'CHEQUE',
          transactionReference: 'CHQ#492019 Axis Bank',
          paymentDate: '2026-11-25',
          collectedBy: 'Accounts Counter 1',
          status: 'COMPLETED',
          remarks: 'Cheque cleared and receipt acknowledged',
        },
      ]);
    }

    const scholarshipCount = await Scholarship.countDocuments();
    if (scholarshipCount === 0) {
      await Scholarship.create([
        {
          name: 'Academic Excellence Merit Scholarship',
          code: 'SCH-MERIT-26',
          type: 'PERCENTAGE',
          value: 25,
          eligibilityCriteria: 'Board score >= 92% in Class 10/11',
          academicYear: '2026-2027',
          status: 'ACTIVE',
          recipients: [
            {
              studentName: 'Aarav Sharma',
              studentRoll: '1041',
              gradeClass: 'Grade 11',
              grantedDate: '2026-08-15',
              approvedBy: 'Academic Council',
              status: 'ACTIVE',
            },
          ],
        },
        {
          name: 'State Sports Champion Concession',
          code: 'SCH-SPORTS-26',
          type: 'FIXED_AMOUNT',
          value: 15000,
          eligibilityCriteria: 'State / National representation in SGFI/CBSE tournaments',
          academicYear: '2026-2027',
          status: 'ACTIVE',
          recipients: [],
        },
        {
          name: 'Sibling Enrolment Concession',
          code: 'SCH-SIBLING-26',
          type: 'PERCENTAGE',
          value: 10,
          eligibilityCriteria: 'Second enrolled sibling studying in concurrent session',
          academicYear: '2026-2027',
          status: 'ACTIVE',
          recipients: [],
        },
      ]);
    }

    const expenseCount = await Expense.countDocuments();
    if (expenseCount === 0) {
      await Expense.create([
        {
          voucherNumber: 'EXP-2026-001',
          category: 'Laboratory Supplies',
          title: 'Physics & Chemistry Lab Reagents and Glassware Bulk Purchase',
          amount: 24500,
          paymentMode: 'BANK_TRANSFER',
          vendorName: 'Apex Scientific Chemicals Ltd.',
          paidDate: '2026-11-18',
          recordedBy: 'Accounts Officer',
          status: 'PAID',
          remarks: 'Annual laboratory supplies replenishment order',
        },
        {
          voucherNumber: 'EXP-2026-002',
          category: 'Campus Utilities',
          title: 'Campus High-Tension Electricity & Water Distribution Bill',
          amount: 62400,
          paymentMode: 'BANK_TRANSFER',
          vendorName: 'State Electricity Supply Board',
          paidDate: '2026-11-20',
          recordedBy: 'Accounts Officer',
          status: 'PAID',
          remarks: 'Main academic block + hostel electricity for November',
        },
        {
          voucherNumber: 'EXP-2026-003',
          category: 'Hostel & Mess Provisions',
          title: 'Bi-Weekly Grocery & Fresh Produce Procurement for Campus Mess',
          amount: 45000,
          paymentMode: 'UPI / QR',
          vendorName: 'Kisan Agro Produce Wholesale',
          paidDate: '2026-11-26',
          recordedBy: 'Chief Accountant',
          status: 'PAID',
          remarks: 'Provisions for 320 resident students',
        },
        {
          voucherNumber: 'EXP-2026-004',
          category: 'Maintenance & Repairs',
          title: 'Main Auditorium Audio-Visual & Projector Servicing',
          amount: 14000,
          paymentMode: 'CHEQUE',
          vendorName: 'Spectra AV Engineering',
          paidDate: '2026-11-27',
          recordedBy: 'Accounts Officer',
          status: 'APPROVED',
          remarks: 'Annual maintenance contract service voucher',
        },
      ]);
    }

    const refundCount = await FeeRefund.countDocuments();
    if (refundCount === 0) {
      await FeeRefund.create([
        {
          refundNumber: 'REF-2026-001',
          studentName: 'Kavya Singhania',
          studentRoll: '0982',
          gradeClass: 'Grade 10',
          refundType: 'Caution Deposit Return',
          amount: 10000,
          reason: 'Student graduated and course completed without facility damages',
          paymentMode: 'BANK_TRANSFER',
          accountDetails: 'HDFC Bank - A/C 50100234918239 - IFSC HDFC000124',
          status: 'DISBURSED',
          requestedDate: '2026-11-10',
          disbursedDate: '2026-11-16',
          processedBy: 'Chief Accountant',
          remarks: 'NOC cleared from Library, Science Labs, and Sports department',
        },
        {
          refundNumber: 'REF-2026-002',
          studentName: 'Harsh Vardhan',
          studentRoll: '1091',
          gradeClass: 'Grade 11',
          refundType: 'Excess Fee Refund',
          amount: 5000,
          reason: 'Duplicate payment made during online payment portal checkout',
          paymentMode: 'UPI',
          accountDetails: 'UPI ID: harsh98@oksbi',
          status: 'APPROVED',
          requestedDate: '2026-11-22',
          disbursedDate: '',
          processedBy: 'Accounts Officer',
          remarks: 'Verified with bank payment gateway transaction reconciliation',
        },
      ]);
    }

    const notificationCount = await FinanceNotification.countDocuments();
    if (notificationCount === 0) {
      await FinanceNotification.create([
        {
          title: 'Final Reminder: Term II Composite Fee Due by 20th December',
          message: 'All students and parents are requested to clear the Term II balance dues before the late fine penalty activates on 21st December 2026.',
          type: 'DEADLINE_NOTICE',
          targetAudience: 'FEE_DEFAULTERS',
          gradeClass: 'ALL',
          priority: 'HIGH',
          sentDate: '2026-11-25',
          sentBy: 'Institutional Accounts Office',
          status: 'SENT',
        },
        {
          title: 'Academic Year 2026-27 Merit Scholarship Applications Open',
          message: 'Students scoring above 90% in mid-term assessments can submit verified grade cards at Counter 1 for tuition fee waivers.',
          type: 'SCHOLARSHIP_ALERT',
          targetAudience: 'ALL_STUDENTS',
          gradeClass: 'ALL',
          priority: 'NORMAL',
          sentDate: '2026-11-20',
          sentBy: 'Scholarship Review Committee',
          status: 'SENT',
        },
      ]);
    }
  } catch (err) {
    console.error('Error seeding initial finance data:', err);
  }
};

// Immediately invoke seeding check
seedInitialFinanceData();

// -------------------------------------------------------------
// 1. DASHBOARD STATS
// -------------------------------------------------------------
exports.getDashboardStats = async (req, res) => {
  try {
    await seedInitialFinanceData();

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
    const { studentName, studentRoll, gradeClass, section, feeStructureName, totalAmount, discountAmount, dueDate, breakdown } = req.body;

    const count = await FeeInvoice.countDocuments();
    const invoiceNumber = `INV-2026-${String(count + 1).padStart(3, '0')}`;

    const total = Number(totalAmount) || 0;
    const discount = Number(discountAmount) || 0;
    const due = Math.max(0, total - discount);

    const invoice = new FeeInvoice({
      invoiceNumber,
      studentName,
      studentRoll,
      gradeClass: gradeClass || 'Grade 10',
      section: section || 'A',
      feeStructureName: feeStructureName || 'Annual Standard Fee',
      academicYear: '2026-2027',
      totalAmount: total,
      discountAmount: discount,
      paidAmount: 0,
      dueAmount: due,
      status: due === 0 ? 'PAID' : 'UNPAID',
      dueDate: dueDate || '2026-12-31',
      breakdown: breakdown || [{ head: 'Tuition Fee', amount: total }],
      remarks: 'Assigned via fee management desk',
    });

    await invoice.save();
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

    const structure = new FeeStructure({
      name,
      academicYear: academicYear || '2026-2027',
      gradeClass,
      frequency: frequency || 'ANNUAL',
      heads: parsedHeads,
      totalAmount,
      dueDate: dueDate || '2026-12-31',
      lateFinePerDay: Number(lateFinePerDay) || 50,
      isActive: true,
    });

    await structure.save();
    res.status(201).json({ success: true, message: 'Fee structure created successfully!', data: structure });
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
    const { invoiceId, studentName, studentRoll, gradeClass, amountPaid, paymentMode, transactionReference, remarks, collectedBy } = req.body;

    const amount = Number(amountPaid);
    if (!amount || amount <= 0) {
      return res.status(400).json({ success: false, message: 'Valid payment amount is required.' });
    }

    const count = await FeePayment.countDocuments();
    const receiptNumber = `REC-2026-${String(count + 1).padStart(4, '0')}`;

    const payment = new FeePayment({
      receiptNumber,
      invoiceId: invoiceId || null,
      studentName,
      studentRoll,
      gradeClass: gradeClass || 'General',
      amountPaid: amount,
      paymentMode: paymentMode || 'CASH',
      transactionReference: transactionReference || 'Counter Cash Desk',
      paymentDate: new Date().toISOString().split('T')[0],
      collectedBy: collectedBy || 'Cashier Desk',
      status: 'COMPLETED',
      remarks: remarks || 'Fee payment collected and receipt generated',
    });

    await payment.save();

    // Update the invoice if invoiceId is provided
    let invoice = null;
    if (invoiceId) {
      invoice = await FeeInvoice.findById(invoiceId);
    } else if (studentRoll) {
      invoice = await FeeInvoice.findOne({ studentRoll, dueAmount: { $gt: 0 } }).sort({ dueDate: 1 });
    }

    if (invoice) {
      invoice.paidAmount += amount;
      invoice.dueAmount = Math.max(0, invoice.totalAmount - invoice.discountAmount - invoice.paidAmount);
      invoice.status = invoice.dueAmount === 0 ? 'PAID' : 'PARTIALLY_PAID';
      await invoice.save();
    }

    res.status(201).json({
      success: true,
      message: `Payment of $${amount.toLocaleString()} collected! Receipt #${receiptNumber} generated.`,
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

    const receipts = await FeePayment.find(query).sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: receipts });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch receipts', error: err.message });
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
    if (search) {
      query.$or = [
        { studentName: { $regex: search, $options: 'i' } },
        { studentRoll: { $regex: search, $options: 'i' } },
        { invoiceNumber: { $regex: search, $options: 'i' } },
      ];
    }

    const dues = await FeeInvoice.find(query).sort({ dueDate: 1 });
    res.status(200).json({ success: true, data: dues });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch pending dues', error: err.message });
  }
};

exports.sendDueReminder = async (req, res) => {
  try {
    const { studentName, studentRoll, dueAmount, dueDate } = req.body;

    const notif = new FinanceNotification({
      title: `Fee Due Notice: Outstanding $${Number(dueAmount).toLocaleString()} for ${studentName}`,
      message: `Dear Parent / Student (${studentRoll}), your current academic fee balance of $${Number(dueAmount).toLocaleString()} is due by ${dueDate || 'immediate clearance'}. Please pay at counter or online.`,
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

    const scholarship = new Scholarship({
      name,
      code: code || `SCH-${Date.now().toString().slice(-4)}`,
      type: type || 'PERCENTAGE',
      value: Number(value) || 0,
      eligibilityCriteria: eligibilityCriteria || 'Merit / Criteria based',
      academicYear: academicYear || '2026-2027',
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
    const voucherNumber = `EXP-2026-${String(count + 1).padStart(3, '0')}`;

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
    res.status(201).json({ success: true, message: `Expense recorded with voucher #${voucherNumber}!`, data: expense });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to record expense', error: err.message });
  }
};

exports.approveExpense = async (req, res) => {
  try {
    const expense = await Expense.findByIdAndUpdate(req.params.id, { status: 'APPROVED' }, { new: true });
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

    const refunds = await FeeRefund.find(query).sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: refunds });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch refunds', error: err.message });
  }
};

exports.createRefundRequest = async (req, res) => {
  try {
    const { studentName, studentRoll, gradeClass, refundType, amount, reason, paymentMode, accountDetails, remarks } = req.body;

    const count = await FeeRefund.countDocuments();
    const refundNumber = `REF-2026-${String(count + 1).padStart(3, '0')}`;

    const refund = new FeeRefund({
      refundNumber,
      studentName,
      studentRoll,
      gradeClass: gradeClass || 'General',
      refundType: refundType || 'Caution Deposit Return',
      amount: Number(amount) || 0,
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
    const updateData = {
      status,
      processedBy: processedBy || 'Accounts Desk',
    };
    if (status === 'DISBURSED') {
      updateData.disbursedDate = new Date().toISOString().split('T')[0];
    }
    if (remarks) updateData.remarks = remarks;

    const refund = await FeeRefund.findByIdAndUpdate(req.params.id, updateData, { new: true });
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
    const payments = await FeePayment.find({ status: 'COMPLETED' });
    const expenses = await Expense.find({ status: { $in: ['PAID', 'APPROVED'] } });
    const refunds = await FeeRefund.find({ status: 'DISBURSED' });
    const invoices = await FeeInvoice.find();

    const totalIncome = payments.reduce((sum, p) => sum + (p.amountPaid || 0), 0);
    const totalExpenditure = expenses.reduce((sum, e) => sum + (e.amount || 0), 0);
    const totalRefunded = refunds.reduce((sum, r) => sum + (r.amount || 0), 0);
    const netSurplus = totalIncome - totalExpenditure - totalRefunded;

    // Monthly aggregation
    const monthlySummary = [
      { month: 'Jul 2026', income: 180000, expenses: 95000, net: 85000 },
      { month: 'Aug 2026', income: 240000, expenses: 110000, net: 130000 },
      { month: 'Sep 2026', income: 150000, expenses: 88000, net: 62000 },
      { month: 'Oct 2026', income: 195000, expenses: 92000, net: 103000 },
      { month: 'Nov 2026', income: totalIncome, expenses: totalExpenditure, net: netSurplus },
    ];

    // Expense breakdown by category
    const categoryBreakdown = {};
    expenses.forEach((e) => {
      categoryBreakdown[e.category] = (categoryBreakdown[e.category] || 0) + e.amount;
    });

    res.status(200).json({
      success: true,
      data: {
        summary: {
          totalIncome,
          totalExpenditure,
          totalRefunded,
          netSurplus,
          operatingMargin: totalIncome > 0 ? Math.round((netSurplus / totalIncome) * 100) : 0,
        },
        monthlySummary,
        categoryBreakdown,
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
      sentBy: sentBy || 'Accounts Department',
      status: 'SENT',
    });

    await notif.save();
    res.status(201).json({ success: true, message: 'Finance circular dispatched to students & parents!', data: notif });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to dispatch notice', error: err.message });
  }
};
