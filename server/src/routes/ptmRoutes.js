const express = require('express');
const router = express.Router();
const ptmController = require('../controllers/ptmController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { requireFeature } = require('../middleware/featureMiddleware');

const STAFF_PTM_ROLES = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER', 'RECEPTIONIST'];

router.use(protect, requireFeature('PTM_SUITE'));

router.get('/overview', authorize(...STAFF_PTM_ROLES, 'PARENT'), ptmController.getPtmOverview);
router.post('/sessions', authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER'), ptmController.createSessionAndSlots);
router.post('/slots/:id/book', authorize('PARENT'), ptmController.bookPtmSlot);
router.patch('/slots/:id/complete', authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER'), ptmController.completePtmSlot);
router.patch('/slots/:id/cancel', authorize(...STAFF_PTM_ROLES, 'PARENT'), ptmController.cancelPtmSlot);

module.exports = router;
