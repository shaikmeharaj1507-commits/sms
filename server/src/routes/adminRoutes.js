const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { requireFeature } = require('../middleware/featureMiddleware');

const ADMIN_ROLES = ['INSTITUTION_ADMIN', 'PRINCIPAL', 'ADMIN'];

router.use(protect);

// 1. Dashboard Overview
router.get('/dashboard', authorize(...ADMIN_ROLES), adminController.getDashboardStats);

// 2. Unified Live Search
router.get('/search', adminController.globalSearch);

// 3. Role & User Management
router.get('/users', authorize(...ADMIN_ROLES), adminController.getUsers);
router.post('/users', authorize(...ADMIN_ROLES), adminController.createUser);
router.put('/users/:id/account-approval', authorize('INSTITUTION_ADMIN'), adminController.reviewUserAccount);
router.put('/users/:id/role', authorize(...ADMIN_ROLES), adminController.updateUserRole);
router.put('/users/:id/status', authorize(...ADMIN_ROLES), adminController.toggleUserStatus);
router.put('/users/:id/reset-password', authorize(...ADMIN_ROLES), adminController.resetUserPassword);
router.put('/users/:id/approve-parent', authorize(...ADMIN_ROLES, 'SUPER_ADMIN'), adminController.approveAndLinkParent);
router.get('/parent-approvals', authorize(...ADMIN_ROLES, 'SUPER_ADMIN'), adminController.getParentApprovals);

// 4. Events & Academic Calendar
router.get('/events', adminController.getEvents);
router.post('/events', authorize(...ADMIN_ROLES), adminController.createEvent);
router.put('/events/:id', authorize(...ADMIN_ROLES), adminController.updateEvent);
router.delete('/events/:id', authorize(...ADMIN_ROLES), adminController.deleteEvent);

// 5. Complaints & Requests (Central Grievance Desk)
router.get('/complaints', authorize(...ADMIN_ROLES), adminController.getComplaints);
router.post('/complaints', adminController.createComplaint);
router.put('/complaints/:id/resolve', authorize(...ADMIN_ROLES), adminController.resolveComplaint);

// 6. Institution Settings (readable by authenticated users for branding/session; mutable by admins)
router.get('/settings', adminController.getSettings);
router.put('/settings', authorize('INSTITUTION_ADMIN', 'ADMIN'), adminController.updateSettings);

// 7. Academic Management Overview
router.get('/academics', authorize(...ADMIN_ROLES, 'TEACHER'), adminController.getAcademicOverview);

// 8. System Audit Logs & Analytics Studio
router.get('/audit-logs', requireFeature('AUDIT_LOGS'), authorize(...ADMIN_ROLES), adminController.getAuditLogs);
router.get('/analytics', requireFeature('REPORTS_ANALYTICS'), authorize(...ADMIN_ROLES, 'ACCOUNTANT'), adminController.getAnalytics);

module.exports = router;
