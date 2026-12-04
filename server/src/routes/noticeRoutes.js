const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  getNotices,
  createNotice,
  updateNotice,
  deleteNotice,
} = require('../controllers/noticeController');

const CAMPUS_NOTICE_READERS = ['INSTITUTION_ADMIN', 'PRINCIPAL', 'ADMIN', 'TEACHER', 'STUDENT', 'PARENT', 'ACCOUNTANT', 'LIBRARIAN', 'WARDEN'];

// Only authenticated users of the school can view internal circulars (Super Admin uses Platform Notices)
router.get('/', protect, authorize(...CAMPUS_NOTICE_READERS), getNotices);

// Only Principal and Institution Admins can post, update or delete circulars for their own school
router.post('/', protect, authorize('INSTITUTION_ADMIN', 'PRINCIPAL', 'ADMIN'), createNotice);
router.put('/:id', protect, authorize('INSTITUTION_ADMIN', 'PRINCIPAL', 'ADMIN'), updateNotice);
router.delete('/:id', protect, authorize('INSTITUTION_ADMIN', 'PRINCIPAL', 'ADMIN'), deleteNotice);

module.exports = router;

