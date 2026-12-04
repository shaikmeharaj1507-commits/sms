const express = require('express');
const router = express.Router();
const admissionController = require('../controllers/admissionController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.get('/', protect, authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'), admissionController.getAdmissions);
router.post('/', protect, admissionController.createAdmission);
router.put('/:id/status', protect, authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'ADMIN'), admissionController.updateAdmissionStatus);
router.delete('/:id', protect, authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'ADMIN'), admissionController.deleteAdmission);

module.exports = router;
