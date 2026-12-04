const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  getSchoolWiseStudents,
  getSchoolWiseFaculty,
  getSchoolWiseClasses,
  getSchoolWiseAdmissions,
  getSchoolWiseFinance,
  getPlatformSettings,
  updatePlatformSettings,
} = require('../controllers/superAdminController');

router.use(protect, authorize('SUPER_ADMIN'));

router.get('/students', getSchoolWiseStudents);
router.get('/faculty', getSchoolWiseFaculty);
router.get('/classes', getSchoolWiseClasses);
router.get('/admissions', getSchoolWiseAdmissions);
router.get('/finance', getSchoolWiseFinance);
router.get('/platform-settings', getPlatformSettings);
router.put('/platform-settings', updatePlatformSettings);

module.exports = router;
