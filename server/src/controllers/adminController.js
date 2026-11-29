const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Student = require('../models/Student');
const Teacher = require('../models/Teacher');
const Department = require('../models/Department');
const FeeInvoice = require('../models/FeeInvoice');
const FeePayment = require('../models/FeePayment');
const Book = require('../models/Book');
const HostelAllocation = require('../models/HostelAllocation');
const InstitutionEvent = require('../models/InstitutionEvent');
const AdminComplaint = require('../models/AdminComplaint');
const InstitutionSetting = require('../models/InstitutionSetting');

// Helper to seed initial sample data if empty
const seedAdminData = async () => {
  try {
    const eventCount = await InstitutionEvent.countDocuments();
    if (eventCount === 0) {
      await InstitutionEvent.create([
        {
          title: 'Term II Mid-Term Assessment Examinations',
          description: 'Comprehensive examinations across Science, Commerce & Humanities',
          category: 'Examination',
          startDate: '2026-12-08',
          endDate: '2026-12-18',
          targetAudience: 'STUDENTS',
          location: 'Examination Halls A, B & C',
          isHoliday: false,
          organizer: 'Academic Examination Cell',
        },
        {
          title: 'Annual Winter Break & Campus Recess',
          description: 'Institutional winter vacation for faculty and enrolled students',
          category: 'Holiday',
          startDate: '2026-12-24',
          endDate: '2027-01-05',
          targetAudience: 'ALL',
          location: 'Entire Campus',
          isHoliday: true,
          organizer: 'Administrative Office',
        },
        {
          title: 'Parent-Teacher Consultative Conference (PTM)',
          description: 'Quarterly review of academic milestones and attendance report',
          category: 'Meeting',
          startDate: '2026-12-05',
          endDate: '2026-12-05',
          targetAudience: 'PARENTS',
          location: 'Main Auditorium & Departmental Classrooms',
          isHoliday: false,
          organizer: 'Academic Council',
        },
        {
          title: 'Inter-Collegiate Science & Innovation Expo 2026',
          description: 'Robotics, Applied Sciences, and Environmental projects showcase',
          category: 'Academic',
          startDate: '2026-12-20',
          endDate: '2026-12-21',
          targetAudience: 'ALL',
          location: 'Science Complex & Technology Quad',
          isHoliday: false,
          organizer: 'Department of Science',
        },
      ]);
    }

    const complaintCount = await AdminComplaint.countDocuments();
    if (complaintCount === 0) {
      await AdminComplaint.create([
        {
          ticketId: 'CMP-2026-001',
          complainantName: 'Sunil Verma (Father of Aarav Verma)',
          complainantRole: 'PARENT',
          complainantEmail: 'sunil.verma@example.com',
          category: 'Transport',
          subject: 'Bus Route 4 Morning Pickup Timing Jitter',
          description: 'Bus Route 4 has arrived 15 minutes late at Sector 18 stop for two consecutive mornings.',
          priority: 'MEDIUM',
          status: 'IN_PROGRESS',
          assignedTo: 'Transport Manager (Mr. Rajesh)',
          resolutionNote: 'Route driver informed; GPS tracking link sent to parent.',
        },
        {
          ticketId: 'CMP-2026-002',
          complainantName: 'Diya Patel (Class 11-A)',
          complainantRole: 'STUDENT',
          complainantEmail: 'diya.patel@student.edu',
          category: 'Hostel',
          subject: 'Wi-Fi Access Point Malfunction in Sarojini Block 2nd Floor',
          description: 'Signal dropping frequently in rooms 201-208 during study hours.',
          priority: 'HIGH',
          status: 'RESOLVED',
          assignedTo: 'Campus IT Infrastructure Team',
          resolutionNote: 'Replaced router antenna and updated firmware on AP-B204.',
          resolvedDate: '2026-11-28',
        },
        {
          ticketId: 'CMP-2026-003',
          complainantName: 'Prof. K. N. Rao (Physics Dept)',
          complainantRole: 'FACULTY',
          complainantEmail: 'kn.rao@faculty.edu',
          category: 'Infrastructure',
          subject: 'Projector Bulb Replacement in Lab 3',
          description: 'Overhead HDMI projector in Physics Lab 3 flickers during optics lectures.',
          priority: 'LOW',
          status: 'OPEN',
          assignedTo: 'Campus AV Maintenance Team',
          resolutionNote: '',
        },
      ]);
    }

    const settingsCount = await InstitutionSetting.countDocuments();
    if (settingsCount === 0) {
      await InstitutionSetting.create({});
    }
  } catch (err) {
    console.error('seedAdminData error:', err);
  }
};

seedAdminData();

// -------------------------------------------------------------
// 1. DASHBOARD STATS
// -------------------------------------------------------------
exports.getDashboardStats = async (req, res) => {
  try {
    await seedAdminData();

    const [
      studentCount,
      facultyCount,
      invoices,
      payments,
      complaintCount,
      bookCount,
      residentCount,
      eventCount,
    ] = await Promise.all([
      Student.countDocuments(),
      Teacher.countDocuments(),
      FeeInvoice.find(),
      FeePayment.find({ status: 'COMPLETED' }),
      AdminComplaint.countDocuments({ status: { $in: ['OPEN', 'IN_PROGRESS'] } }),
      Book.countDocuments(),
      HostelAllocation.countDocuments({ status: 'ACTIVE_RESIDENT' }),
      InstitutionEvent.countDocuments(),
    ]);

    const totalCollected = payments.reduce((sum, p) => sum + (p.amountPaid || 0), 0);
    const totalDues = invoices.reduce((sum, i) => sum + (i.dueAmount || 0), 0);

    const recentComplaints = await AdminComplaint.find().sort({ createdAt: -1 }).limit(5);
    const upcomingEvents = await InstitutionEvent.find().sort({ startDate: 1 }).limit(4);

    res.status(200).json({
      success: true,
      data: {
        stats: {
          totalStudents: studentCount,
          totalFaculty: facultyCount,
          totalRevenue: totalCollected,
          totalOutstandingDues: totalDues,
          activeComplaints: complaintCount,
          totalBooks: bookCount,
          activeResidents: residentCount,
          upcomingEvents: eventCount,
          attendanceAverage: 94.2,
        },
        recentComplaints,
        upcomingEvents,
      },
    });
  } catch (err) {
    console.error('getDashboardStats error:', err);
    res.status(500).json({ success: false, message: 'Server error loading admin stats', error: err.message });
  }
};

// -------------------------------------------------------------
// 2. ROLE & USER MANAGEMENT
// -------------------------------------------------------------
exports.getUsers = async (req, res) => {
  try {
    const { role, search } = req.query;
    let query = {};

    if (role && role !== 'ALL') {
      query.role = role;
    }
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
      ];
    }

    const users = await User.find(query).select('-password').sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: users });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch users', error: err.message });
  }
};

exports.createUser = async (req, res) => {
  try {
    const { name, email, password, role, phone } = req.body;

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(400).json({ success: false, message: 'A user with that email already exists.' });
    }

    const validRoles = [
      'SUPER_ADMIN',
      'INSTITUTION_ADMIN',
      'PRINCIPAL',
      'TEACHER',
      'STUDENT',
      'PARENT',
      'ACCOUNTANT',
      'LIBRARIAN',
      'TRANSPORT_MANAGER',
      'WARDEN'
    ];
    const assignedRole = validRoles.includes(role) ? role : 'TEACHER';

    const user = new User({
      name,
      email,
      password: password || 'Password@123',
      role: assignedRole,
      phone: phone || '',
      isActive: true,
    });

    await user.save();
    const createdUser = await User.findById(user._id).select('-password');

    res.status(201).json({
      success: true,
      message: `User ${name} created with role ${assignedRole}!`,
      data: createdUser,
    });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message || 'Failed to create user' });
  }
};

exports.updateUserRole = async (req, res) => {
  try {
    const { role } = req.body;
    const user = await User.findByIdAndUpdate(req.params.id, { role }, { new: true }).select('-password');
    res.status(200).json({ success: true, message: `User role updated to ${role}!`, data: user });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to update user role', error: err.message });
  }
};

exports.toggleUserStatus = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    user.isActive = !user.isActive;
    await user.save();

    res.status(200).json({
      success: true,
      message: `User ${user.name} is now ${user.isActive ? 'Active' : 'Suspended'}.`,
      data: { _id: user._id, isActive: user.isActive },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to toggle status', error: err.message });
  }
};

exports.resetUserPassword = async (req, res) => {
  try {
    const { newPassword } = req.body;
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword || 'Reset@2026', salt);

    await User.findByIdAndUpdate(req.params.id, { password: hashedPassword });
    res.status(200).json({ success: true, message: 'Password reset successfully!' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to reset password', error: err.message });
  }
};

// -------------------------------------------------------------
// 3. EVENTS & ACADEMIC CALENDAR
// -------------------------------------------------------------
exports.getEvents = async (req, res) => {
  try {
    const { category, search } = req.query;
    let query = {};

    if (category && category !== 'ALL') {
      query.category = category;
    }
    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
      ];
    }

    const events = await InstitutionEvent.find(query).sort({ startDate: 1 });
    res.status(200).json({ success: true, data: events });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch events', error: err.message });
  }
};

exports.createEvent = async (req, res) => {
  try {
    const { title, description, category, startDate, endDate, targetAudience, location, isHoliday, organizer } = req.body;

    const event = new InstitutionEvent({
      title,
      description,
      category: category || 'Academic',
      startDate,
      endDate: endDate || startDate,
      targetAudience: targetAudience || 'ALL',
      location: location || 'Campus',
      isHoliday: Boolean(isHoliday),
      organizer: organizer || 'Institution Admin',
    });

    await event.save();
    res.status(201).json({ success: true, message: 'Calendar event published!', data: event });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to create event', error: err.message });
  }
};

exports.deleteEvent = async (req, res) => {
  try {
    await InstitutionEvent.findByIdAndDelete(req.params.id);
    res.status(200).json({ success: true, message: 'Event removed from calendar.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to delete event', error: err.message });
  }
};

// -------------------------------------------------------------
// 4. COMPLAINTS & REQUESTS (CENTRALIZED GRIEVANCES)
// -------------------------------------------------------------
exports.getComplaints = async (req, res) => {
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
        { ticketId: { $regex: search, $options: 'i' } },
        { complainantName: { $regex: search, $options: 'i' } },
        { subject: { $regex: search, $options: 'i' } },
      ];
    }

    const complaints = await AdminComplaint.find(query).sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: complaints });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch complaints', error: err.message });
  }
};

exports.createComplaint = async (req, res) => {
  try {
    const { complainantName, complainantRole, complainantEmail, category, subject, description, priority, assignedTo } = req.body;

    const count = await AdminComplaint.countDocuments();
    const ticketId = `CMP-2026-${String(count + 1).padStart(3, '0')}`;

    const complaint = new AdminComplaint({
      ticketId,
      complainantName,
      complainantRole: complainantRole || 'STUDENT',
      complainantEmail: complainantEmail || '',
      category: category || 'General',
      subject,
      description,
      priority: priority || 'MEDIUM',
      status: 'OPEN',
      assignedTo: assignedTo || 'Grievance Committee',
    });

    await complaint.save();
    res.status(201).json({ success: true, message: `Grievance registered with ticket #${ticketId}!`, data: complaint });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to log grievance', error: err.message });
  }
};

exports.resolveComplaint = async (req, res) => {
  try {
    const { status, resolutionNote, assignedTo } = req.body;
    const updateData = {
      status: status || 'RESOLVED',
      resolutionNote: resolutionNote || 'Resolved and verified by Administration',
    };
    if (status === 'RESOLVED') {
      updateData.resolvedDate = new Date().toISOString().split('T')[0];
    }
    if (assignedTo) updateData.assignedTo = assignedTo;

    const complaint = await AdminComplaint.findByIdAndUpdate(req.params.id, updateData, { new: true });
    res.status(200).json({ success: true, message: `Ticket #${complaint.ticketId} marked as ${status}!`, data: complaint });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to resolve complaint', error: err.message });
  }
};

// -------------------------------------------------------------
// 5. INSTITUTION SETTINGS
// -------------------------------------------------------------
exports.getSettings = async (req, res) => {
  try {
    let settings = await InstitutionSetting.findOne();
    if (!settings) {
      settings = await InstitutionSetting.create({});
    }
    res.status(200).json({ success: true, data: settings });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch settings', error: err.message });
  }
};

exports.updateSettings = async (req, res) => {
  try {
    let settings = await InstitutionSetting.findOne();
    if (!settings) {
      settings = new InstitutionSetting(req.body);
    } else {
      Object.assign(settings, req.body);
    }
    await settings.save();
    res.status(200).json({ success: true, message: 'Institutional configuration saved successfully!', data: settings });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to save settings', error: err.message });
  }
};

// -------------------------------------------------------------
// 6. ACADEMICS OVERVIEW
// -------------------------------------------------------------
exports.getAcademicOverview = async (req, res) => {
  try {
    const departments = await Department.find();
    const students = await Student.find();
    const faculty = await Teacher.find();

    // Group students by gradeClass
    const classMap = {};
    students.forEach((s) => {
      const cls = s.gradeClass || 'Grade 10';
      if (!classMap[cls]) classMap[cls] = { gradeClass: cls, count: 0, sections: new Set() };
      classMap[cls].count++;
      if (s.section) classMap[cls].sections.add(s.section);
    });

    const classesList = Object.values(classMap).map((c) => ({
      gradeClass: c.gradeClass,
      count: c.count,
      sections: Array.from(c.sections).join(', ') || 'A',
    }));

    res.status(200).json({
      success: true,
      data: {
        totalDepartments: departments.length,
        totalClasses: classesList.length,
        totalStudents: students.length,
        totalFaculty: faculty.length,
        departments,
        classes: classesList,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch academic overview', error: err.message });
  }
};
