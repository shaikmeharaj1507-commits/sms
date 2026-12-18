const express = require('express');
const router = express.Router();
const healthController = require('../controllers/healthController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { requireFeature } = require('../middleware/featureMiddleware');

const NURSE_ROLES = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'NURSE'];

router.use(protect, requireFeature('CAMPUS_CLINIC'));

router.get('/my-child', authorize('STUDENT', 'PARENT'), healthController.getMyChildHealth);
router.patch(
  '/visits/:id/acknowledge',
  authorize('PARENT', 'NURSE', 'PRINCIPAL', 'INSTITUTION_ADMIN', 'SUPER_ADMIN'),
  healthController.acknowledgeInfirmaryVisit
);

router.get('/overview', authorize(...NURSE_ROLES), healthController.getHealthOverview);
router.get('/profiles', authorize(...NURSE_ROLES), healthController.getHealthProfiles);
router.put('/profiles/:studentId', authorize(...NURSE_ROLES), healthController.upsertHealthProfile);
router.get('/visits', authorize(...NURSE_ROLES), healthController.getInfirmaryVisits);
router.post('/visits', authorize(...NURSE_ROLES), healthController.createInfirmaryVisit);
router.patch('/visits/:id', authorize(...NURSE_ROLES), healthController.updateInfirmaryVisit);
router.delete('/visits/:id', authorize(...NURSE_ROLES), healthController.deleteInfirmaryVisit);

module.exports = router;
