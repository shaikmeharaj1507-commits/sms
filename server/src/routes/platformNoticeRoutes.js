const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  getPlatformNotices,
  createPlatformNotice,
  updatePlatformNotice,
  updatePlatformNoticeStatus,
  addPlatformNoticeReply,
  deletePlatformNotice,
} = require('../controllers/platformNoticeController');

const PLATFORM_NOTICE_ROLES = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'ADMIN'];

router.use(protect, authorize(...PLATFORM_NOTICE_ROLES));

router.get('/', getPlatformNotices);
router.post('/', createPlatformNotice);
router.put('/:id', updatePlatformNotice);
router.patch('/:id/status', updatePlatformNoticeStatus);
router.post('/:id/replies', addPlatformNoticeReply);
router.delete('/:id', deletePlatformNotice);

module.exports = router;
