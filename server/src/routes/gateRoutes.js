const express = require('express');
const router = express.Router();
const gateController = require('../controllers/gateController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { requireFeature } = require('../middleware/featureMiddleware');

const GATE_ROLES = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'SECURITY'];

router.use(protect, requireFeature('GATE_SECURITY'), authorize(...GATE_ROLES));

router.get('/overview', gateController.getGateOverview);
router.get('/verify', gateController.verifyGateQuery);
router.post('/logs', gateController.recordGateLog);

module.exports = router;
