const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  getNotices,
  getUnreadNoticeCount,
  markAllNoticesRead,
  createNotice,
  updateNotice,
  deleteNotice,
} = require('../controllers/noticeController');

const CAMPUS_NOTICE_READERS = [
  'INSTITUTION_ADMIN',
  'PRINCIPAL',
  'ADMIN',
  'TEACHER',
  'STUDENT',
  'PARENT',
  'ACCOUNTANT',
  'LIBRARIAN',
  'WARDEN',
  'TRANSPORT_MANAGER',
  'EXAM_CONTROLLER',
  'RECEPTIONIST',
  'NURSE',
  'SECURITY',
];

// Only authenticated users of the school can view internal circulars (Super Admin uses Platform Notices)
router.get('/', protect, authorize(...CAMPUS_NOTICE_READERS), getNotices);
router.get('/unread-count', protect, authorize(...CAMPUS_NOTICE_READERS), getUnreadNoticeCount);
router.patch('/read-all', protect, authorize(...CAMPUS_NOTICE_READERS), markAllNoticesRead);

// Only Principal and Institution Admins can post, update or delete circulars for their own school
router.post('/', protect, authorize('INSTITUTION_ADMIN', 'PRINCIPAL', 'ADMIN'), createNotice);
router.put('/:id', protect, authorize('INSTITUTION_ADMIN', 'PRINCIPAL', 'ADMIN'), updateNotice);
router.delete('/:id', protect, authorize('INSTITUTION_ADMIN', 'PRINCIPAL', 'ADMIN'), deleteNotice);

module.exports = router;

