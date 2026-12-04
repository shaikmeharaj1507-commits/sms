const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  getNotices,
  createNotice,
  updateNotice,
  deleteNotice,
} = require('../controllers/noticeController');

// All authenticated users can view circulars
router.get('/', protect, getNotices);

// Only Principal and Admins can post, update or delete circulars
router.post('/', protect, authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'ADMIN'), createNotice);
router.put('/:id', protect, authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'ADMIN'), updateNotice);
router.delete('/:id', protect, authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'ADMIN'), deleteNotice);

module.exports = router;

