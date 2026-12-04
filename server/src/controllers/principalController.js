const Student = require('../models/Student');
const Teacher = require('../models/Teacher');
const Department = require('../models/Department');
const Attendance = require('../models/Attendance');
const LeaveRequest = require('../models/LeaveRequest');
const Admission = require('../models/Admission');
const HostelAllocation = require('../models/HostelAllocation');
const FeeInvoice = require('../models/FeeInvoice');
const FeePayment = require('../models/FeePayment');
const Expense = require('../models/Expense');
const Notice = require('../models/Notice');
const InstitutionEvent = require('../models/InstitutionEvent');
const AdminComplaint = require('../models/AdminComplaint');
const Exam = require('../models/Exam');
const ExamResult = require('../models/ExamResult');
const InstitutionSetting = require('../models/InstitutionSetting');
const AuditLog = require('../models/AuditLog');
const User = require('../models/User');

/**
 * Aggregate live institutional metrics for the Principal Executive Dashboard.
 * GET /api/v1/principal/dashboard
 */
exports.getPrincipalDashboard = async (req, res, next) => {
  try {
    const today = new Date().toISOString().split('T')[0];

    const [
      students,
      activeFaculty,
      totalDepartments,
      attendanceRecords,
      pendingLeaves,
      admissions,
      activeHostelResidents,
      invoices,
      payments,
      expenses,
      recentNotices,
      upcomingEvents,
      openComplaintsCount,
      upcomingExams,
      examResults,
      recentAuditLogs,
      institution,
      pendingParentsCount,
    ] = await Promise.all([
      Student.find().select('name rollNo gradeClass section studentType').lean(),
      Teacher.countDocuments(),
      Department.countDocuments(),
      Attendance.find().sort({ date: -1, createdAt: -1 }).lean(),
      LeaveRequest.find({
        status: 'PENDING_APPROVAL',
        $or: [
          { targetRoles: 'PRINCIPAL' },
          { targetRoles: { $exists: false } },
          { targetRoles: { $size: 0 } },
        ],
      }).sort({ createdAt: -1 }).limit(10).lean(),
      Admission.find().sort({ createdAt: -1 }).lean(),
      HostelAllocation.countDocuments({ status: 'ACTIVE_RESIDENT' }),
      FeeInvoice.find().select('totalAmount paidAmount dueAmount status').lean(),
      FeePayment.find({ status: 'COMPLETED' }).select('amountPaid').lean(),
      Expense.find().select('amount').lean(),
      Notice.find({ status: 'Active' }).sort({ date: -1, createdAt: -1 }).limit(5).lean(),
      InstitutionEvent.find({ startDate: { $gte: today } }).sort({ startDate: 1 }).limit(5).lean(),
      AdminComplaint.countDocuments({ status: { $in: ['OPEN', 'IN_PROGRESS'] } }),
      Exam.find().sort({ date: 1 }).limit(5).lean(),
      ExamResult.find().sort({ createdAt: -1 }).limit(12).lean(),
      AuditLog.find().sort({ createdAt: -1 }).limit(6).lean(),
      InstitutionSetting.findOne().lean(),
      User.countDocuments({
        role: 'PARENT',
        $or: [
          { parentApprovalStatus: 'PENDING' },
          { parentApproved: false, parentApprovalStatus: { $ne: 'REJECTED' } },
        ],
      }),
    ]);

    const totalStudents = students.length;

    // Overall attendance & Monday-Saturday trend
    const presentOrLate = attendanceRecords.filter((r) => r.status === 'Present' || r.status === 'Late').length;
    const attendanceAverage = attendanceRecords.length > 0
      ? Number(((presentOrLate / attendanceRecords.length) * 100).toFixed(1))
      : 0;

    const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const weeklyAttendance = dayNames.map((day, idx) => {
      const targetJsDay = idx + 1;
      const dayRecords = attendanceRecords.filter((r) => {
        if (!r.date) return false;
        const d = new Date(r.date);
        return !isNaN(d.getTime()) && d.getDay() === targetJsDay;
      });
      const dayPresent = dayRecords.filter((r) => r.status === 'Present' || r.status === 'Late').length;
      return {
        day,
        attendance: dayRecords.length > 0 ? Math.round((dayPresent / dayRecords.length) * 100) : 0,
      };
    });

    // Latest completed attendance sessions grouped by date + class + section
    const sessionMap = new Map();
    for (const r of attendanceRecords) {
      const key = `${r.date || ''}__${r.gradeClass || 'General'}__${r.section || 'A'}`;
      if (!sessionMap.has(key)) {
        sessionMap.set(key, {
          date: r.date,
          gradeClass: r.gradeClass || 'General',
          section: r.section || 'A',
          present: 0,
          absent: 0,
          late: 0,
          total: 0,
        });
      }
      const s = sessionMap.get(key);
      s.total += 1;
      if (r.status === 'Present') s.present += 1;
      else if (r.status === 'Late') s.late += 1;
      else s.absent += 1;
    }
    const recentAttendanceDates = Array.from(sessionMap.values())
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))
      .slice(0, 6)
      .map((s) => ({
        ...s,
        rate: s.total > 0 ? Math.round(((s.present + s.late) / s.total) * 100) : 0,
      }));

    // Financials in INR
    const totalFeeCollected = payments.reduce((sum, p) => sum + (Number(p.amountPaid) || 0), 0);
    const totalExpenses = expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
    const pendingFeeDues = invoices.reduce((sum, inv) => sum + (Number(inv.dueAmount) || 0), 0);

    // Admissions pipeline counts
    const admissionsSummary = {
      total: admissions.length,
      underReview: admissions.filter((a) => ['UNDER_REVIEW', 'SUBMITTED', 'Pending'].includes(a.status)).length,
      accepted: admissions.filter((a) => ['OFFER_ACCEPTED', 'Approved', 'ENROLLED'].includes(a.status)).length,
      rejected: admissions.filter((a) => ['REJECTED', 'Rejected'].includes(a.status)).length,
    };

    // Exam performance KPIs
    const averageExamPercentage = examResults.length > 0
      ? Number((examResults.reduce((s, r) => s + (Number(r.percentage) || 0), 0) / examResults.length).toFixed(1))
      : 0;
    const passedCount = examResults.filter((r) => String(r.status).toLowerCase() === 'passed').length;
    const examPassRate = examResults.length > 0 ? Math.round((passedCount / examResults.length) * 100) : 0;

    // Class strength distribution
    const classCounts = new Map();
    for (const stu of students) {
      const cls = stu.gradeClass || 'Unassigned';
      classCounts.set(cls, (classCounts.get(cls) || 0) + 1);
    }
    const classDistribution = Array.from(classCounts.entries())
      .map(([gradeClass, count]) => ({ gradeClass, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    res.status(200).json({
      success: true,
      data: {
        stats: {
          totalStudents,
          activeFaculty,
          totalDepartments,
          attendanceAverage,
          pendingLeavesCount: pendingLeaves.length,
          pendingAdmissionsCount: admissionsSummary.underReview,
          pendingParentsCount,
          totalAdmissions: admissionsSummary.total,
          activeHostelResidents,
          totalFeeCollected,
          totalExpenses,
          pendingFeeDues,
          openComplaintsCount,
          averageExamPercentage,
          examPassRate,
          hostelStudents: students.filter((s) => s.studentType === 'Hostel').length,
          dayScholars: students.filter((s) => s.studentType !== 'Hostel').length,
        },
        weeklyAttendance,
        recentAttendanceDates,
        pendingLeaves,
        admissionsSummary,
        recentAdmissions: admissions.slice(0, 5),
        recentNotices,
        upcomingEvents,
        upcomingExams,
        recentExamResults: examResults.slice(0, 6),
        classDistribution,
        recentAuditLogs,
        institution: institution || null,
      },
    });
  } catch (err) {
    next(err);
  }
};
