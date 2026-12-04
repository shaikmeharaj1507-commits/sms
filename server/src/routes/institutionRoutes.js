const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  verifyInstitutionCode,
  getPublicInstitutions,
  getInstitutions,
  getMyEntitlements,
  createInstitution,
  updateInstitution,
  toggleInstitutionStatus,
  getInstitutionAdmins,
  recordSubscriptionPayment,
  updateInstitutionEntitlements,
} = require('../controllers/institutionController');

router.get('/public', getPublicInstitutions);
router.get('/verify-code/:code', verifyInstitutionCode);

router.use(protect);

router.get('/my-entitlements', getMyEntitlements);
router.get('/', getInstitutions);
router.post('/', authorize('SUPER_ADMIN'), createInstitution);
router.put('/:id', authorize('SUPER_ADMIN'), updateInstitution);
router.patch('/:id/status', authorize('SUPER_ADMIN'), toggleInstitutionStatus);
router.patch('/:id/subscription', authorize('SUPER_ADMIN'), recordSubscriptionPayment);
router.patch('/:id/entitlements', authorize('SUPER_ADMIN'), updateInstitutionEntitlements);
router.get('/:id/admins', authorize('SUPER_ADMIN'), getInstitutionAdmins);

module.exports = router;
