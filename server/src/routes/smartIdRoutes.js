const express = require('express');
const router = express.Router();
const smartIdController = require('../controllers/smartIdController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { requireFeature } = require('../middleware/featureMiddleware');

const ALL_CAMPUS_CARD_HOLDERS = [
  'INSTITUTION_ADMIN',
  'PRINCIPAL',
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

const SCANNER_ROLES = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'SECURITY', 'NURSE', 'TEACHER', 'LIBRARIAN'];

router.use(protect, requireFeature('SMART_ID_CARDS'));

router.get('/my-card', authorize(...ALL_CAMPUS_CARD_HOLDERS), smartIdController.getMySmartCard);
router.get('/cards', authorize(...SCANNER_ROLES), smartIdController.listSmartCards);
router.post('/verify', authorize(...SCANNER_ROLES), smartIdController.verifySmartCard);
router.post('/cards/:id/regenerate', authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'), smartIdController.regenerateSmartCard);
router.patch('/cards/:id/revoke', authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'), smartIdController.revokeSmartCard);

module.exports = router;
