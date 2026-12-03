const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/authMiddleware');

// 1. Dashboard Overview
router.get('/dashboard', adminController.getDashboardStats);

// 2. Role & User Management
router.get('/users', adminController.getUsers);
router.post('/users', adminController.createUser);
router.put('/users/:id/role', adminController.updateUserRole);
router.put('/users/:id/status', adminController.toggleUserStatus);
router.put('/users/:id/reset-password', adminController.resetUserPassword);
router.put('/users/:id/approve-parent', protect, authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'ADMIN'), adminController.approveAndLinkParent);

// 3. Events & Academic Calendar
router.get('/events', adminController.getEvents);
router.post('/events', protect, authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'ADMIN'), adminController.createEvent);
router.put('/events/:id', protect, authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'ADMIN'), adminController.updateEvent);
router.delete('/events/:id', protect, authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'ADMIN'), adminController.deleteEvent);

// 4. Complaints & Requests (Central Grievance Desk)
router.get('/complaints', adminController.getComplaints);
router.post('/complaints', adminController.createComplaint);
router.put('/complaints/:id/resolve', adminController.resolveComplaint);

// 5. Institution Settings
router.get('/settings', adminController.getSettings);
router.put('/settings', adminController.updateSettings);

// 6. Academic Management Overview
router.get('/academics', adminController.getAcademicOverview);

// 7. System Audit Logs & Analytics Studio
router.get('/audit-logs', adminController.getAuditLogs);
router.get('/analytics', adminController.getAnalytics);

module.exports = router;
