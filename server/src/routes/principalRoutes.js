const express = require('express');
const router = express.Router();
const { getPrincipalDashboard } = require('../controllers/principalController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.use(protect);
router.use(authorize('PRINCIPAL', 'SUPER_ADMIN'));

router.get('/dashboard', getPrincipalDashboard);

module.exports = router;
