const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const {
  getDashboardStats,
  getResidents,
  allocateResident,
  reallocateResident,
  vacateResident,
  getRooms,
  createRoom,
  updateRoom,
  deleteRoom,
  getAttendance,
  saveAttendance,
  getOutpasses,
  createOutpass,
  updateOutpassStatus,
  getComplaints,
  createComplaint,
  updateComplaintStatus,
  getVisitors,
  createVisitor,
  checkOutVisitor,
  getMessMenu,
  updateMessMenu,
  getAnnouncements,
  createAnnouncement,
  deleteAnnouncement,
  getReportsData,
  saveReportSnapshot,
  deleteReportSnapshot,
} = require('../controllers/hostelController');

const router = express.Router();

// Optional authentication middleware that populates req.user if token is present
const optionalAuth = async (req, res, next) => {
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      const token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET || 'super_secret_jwt_access_key_sms_2026_dev_env_only');
      const user = await User.findById(decoded.id).select('-password');
      if (user) {
        req.user = user;
        if (decoded.role) req.user.role = decoded.role;
      }
    } catch (e) {
      // Ignored for optional auth
    }
  }
  next();
};

// 1. Dashboard
router.get('/dashboard', optionalAuth, getDashboardStats);

// 2. Hostel Students
router.get('/residents', optionalAuth, getResidents);
router.post('/residents', optionalAuth, allocateResident);
router.put('/residents/:id/reallocate', optionalAuth, reallocateResident);
router.put('/residents/:id/vacate', optionalAuth, vacateResident);

// 3. Hostel & Room Management
router.get('/rooms', optionalAuth, getRooms);
router.post('/rooms', optionalAuth, createRoom);
router.put('/rooms/:id', optionalAuth, updateRoom);
router.put('/rooms/:id/status', optionalAuth, updateRoom);
router.delete('/rooms/:id', optionalAuth, deleteRoom);

// 4. Hostel Attendance
router.get('/attendance', optionalAuth, getAttendance);
router.post('/attendance', optionalAuth, saveAttendance);

// 5. Leave & Outpass
router.get('/outpass', optionalAuth, getOutpasses);
router.get('/outpasses', optionalAuth, getOutpasses);
router.post('/outpass', optionalAuth, createOutpass);
router.post('/outpasses', optionalAuth, createOutpass);
router.put('/outpass/:id/status', optionalAuth, updateOutpassStatus);
router.put('/outpasses/:id/status', optionalAuth, updateOutpassStatus);

// 6. Complaints & Maintenance
router.get('/complaints', optionalAuth, getComplaints);
router.post('/complaints', optionalAuth, createComplaint);
router.put('/complaints/:id/status', optionalAuth, updateComplaintStatus);

// 7. Visitor Management
router.get('/visitors', optionalAuth, getVisitors);
router.post('/visitors', optionalAuth, createVisitor);
router.put('/visitors/:id/checkout', optionalAuth, checkOutVisitor);

// 8. Mess Management
router.get('/mess', optionalAuth, getMessMenu);
router.put('/mess', optionalAuth, updateMessMenu);

// 9. Announcements & Notifications
router.get('/announcements', optionalAuth, getAnnouncements);
router.post('/announcements', optionalAuth, createAnnouncement);
router.delete('/announcements/:id', optionalAuth, deleteAnnouncement);

// 10. Reports
router.get('/reports', optionalAuth, getReportsData);
router.post('/reports', optionalAuth, saveReportSnapshot);
router.delete('/reports/:id', optionalAuth, deleteReportSnapshot);

module.exports = router;
