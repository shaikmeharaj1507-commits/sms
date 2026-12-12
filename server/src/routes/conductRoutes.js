const express = require('express');
const router = express.Router();
const conductController = require('../controllers/conductController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { requireFeature } = require('../middleware/featureMiddleware');

const STAFF_ROLES = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER', 'WARDEN'];

router.use(protect, requireFeature('CONDUCT_MERIT'));

router.get('/overview', authorize(...STAFF_ROLES, 'STUDENT', 'PARENT'), conductController.getConductOverview);
router.post('/', authorize(...STAFF_ROLES), conductController.createConductRecord);
router.patch('/:id/acknowledge', authorize('PARENT'), conductController.acknowledgeConductRecord);

module.exports = router;
