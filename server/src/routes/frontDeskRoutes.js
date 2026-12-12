const express = require('express');
const router = express.Router();
const frontDeskController = require('../controllers/frontDeskController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { requireFeature } = require('../middleware/featureMiddleware');

const FRONT_DESK_ROLES = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'RECEPTIONIST'];

router.use(protect, requireFeature('FRONT_DESK'));

router.get('/overview', authorize(...FRONT_DESK_ROLES), frontDeskController.getFrontDeskOverview);
router.get('/visitors', authorize(...FRONT_DESK_ROLES, 'SECURITY'), frontDeskController.getVisitors);
router.post('/visitors/check-in', authorize(...FRONT_DESK_ROLES, 'SECURITY'), frontDeskController.checkInVisitor);
router.patch('/visitors/:id/check-out', authorize(...FRONT_DESK_ROLES, 'SECURITY'), frontDeskController.checkOutVisitor);

router.get('/inquiries', authorize(...FRONT_DESK_ROLES), frontDeskController.getInquiries);
router.post('/inquiries', authorize(...FRONT_DESK_ROLES), frontDeskController.createInquiry);
router.patch('/inquiries/:id', authorize(...FRONT_DESK_ROLES), frontDeskController.updateInquiryStatus);
router.post('/inquiries/:id/convert', authorize(...FRONT_DESK_ROLES), frontDeskController.convertInquiryToAdmission);

module.exports = router;
