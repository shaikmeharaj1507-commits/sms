const express = require('express');
const { protect, authorize } = require('../middleware/authMiddleware');
const { requireFeature } = require('../middleware/featureMiddleware');
const {
  getDashboardStats,
  getResidents,
  getAvailableHostelStudents,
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
const WARDEN_ROLES = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'WARDEN'];
const ROOM_ADMIN_ROLES = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'];

router.use(protect, requireFeature('HOSTEL'));

// 1. Dashboard
router.get('/dashboard', authorize(...WARDEN_ROLES), getDashboardStats);

// 2. Hostel Students
router.get('/residents', authorize(...WARDEN_ROLES, 'STUDENT', 'PARENT'), getResidents);
router.get('/residents/available', authorize(...WARDEN_ROLES), getAvailableHostelStudents);
router.post('/residents', authorize(...WARDEN_ROLES), allocateResident);
router.put('/residents/:id/reallocate', authorize(...WARDEN_ROLES), reallocateResident);
router.put('/residents/:id/vacate', authorize(...WARDEN_ROLES), vacateResident);

// 3. Hostel & Room Management
router.get('/rooms', authorize(...WARDEN_ROLES), getRooms);
router.post('/rooms', authorize(...ROOM_ADMIN_ROLES), createRoom);
router.put('/rooms/:id', authorize(...ROOM_ADMIN_ROLES), updateRoom);
router.put('/rooms/:id/status', authorize(...ROOM_ADMIN_ROLES), updateRoom);
router.delete('/rooms/:id', authorize(...ROOM_ADMIN_ROLES), deleteRoom);

// 4. Hostel Attendance
router.get('/attendance', authorize(...WARDEN_ROLES, 'STUDENT', 'PARENT'), getAttendance);
router.post('/attendance', authorize(...WARDEN_ROLES), saveAttendance);

// 5. Leave & Outpass
router.get('/outpass', authorize(...WARDEN_ROLES, 'STUDENT', 'PARENT'), getOutpasses);
router.get('/outpasses', authorize(...WARDEN_ROLES, 'STUDENT', 'PARENT'), getOutpasses);
router.post('/outpass', authorize(...WARDEN_ROLES, 'STUDENT', 'PARENT'), createOutpass);
router.post('/outpasses', authorize(...WARDEN_ROLES, 'STUDENT', 'PARENT'), createOutpass);
router.put('/outpass/:id/status', authorize(...WARDEN_ROLES), updateOutpassStatus);
router.put('/outpasses/:id/status', authorize(...WARDEN_ROLES), updateOutpassStatus);

// 6. Complaints & Maintenance
router.get('/complaints', authorize(...WARDEN_ROLES, 'STUDENT', 'PARENT'), getComplaints);
router.post('/complaints', authorize(...WARDEN_ROLES, 'STUDENT', 'PARENT'), createComplaint);
router.put('/complaints/:id/status', authorize(...WARDEN_ROLES), updateComplaintStatus);

// 7. Visitor Management
router.get('/visitors', authorize(...WARDEN_ROLES, 'STUDENT', 'PARENT'), getVisitors);
router.post('/visitors', authorize(...WARDEN_ROLES), createVisitor);
router.put('/visitors/:id/checkout', authorize(...WARDEN_ROLES), checkOutVisitor);

// 8. Mess Management
router.get('/mess', getMessMenu);
router.put('/mess', authorize(...WARDEN_ROLES), updateMessMenu);

// 9. Announcements & Notifications
router.get('/announcements', getAnnouncements);
router.post('/announcements', authorize(...WARDEN_ROLES), createAnnouncement);
router.delete('/announcements/:id', authorize(...WARDEN_ROLES), deleteAnnouncement);

// 10. Reports
router.get('/reports', authorize(...WARDEN_ROLES), getReportsData);
router.post('/reports', authorize(...WARDEN_ROLES), saveReportSnapshot);
router.delete('/reports/:id', authorize(...WARDEN_ROLES), deleteReportSnapshot);

module.exports = router;
