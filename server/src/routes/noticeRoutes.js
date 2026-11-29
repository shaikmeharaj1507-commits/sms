const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  getNotices,
  createNotice,
  deleteNotice,
} = require('../controllers/noticeController');

// All authenticated users can view circulars
router.get('/', getNotices);

// Only Principal and Admins can post or delete circulars
router.post('/', protect, authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'), createNotice);
router.delete('/:id', protect, authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'), deleteNotice);

module.exports = router;

