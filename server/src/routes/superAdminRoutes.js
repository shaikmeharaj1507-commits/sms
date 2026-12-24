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
  getOverviewCampusImages,
  uploadOverviewCampusImage,
  updateOverviewCampusImage,
  selectOverviewCampusImage,
  deleteOverviewCampusImage,
} = require('../controllers/superAdminController');

router.use(protect, authorize('SUPER_ADMIN'));

router.get('/students', getSchoolWiseStudents);
router.get('/faculty', getSchoolWiseFaculty);
router.get('/classes', getSchoolWiseClasses);
router.get('/admissions', getSchoolWiseAdmissions);
router.get('/finance', getSchoolWiseFinance);
router.get('/platform-settings', getPlatformSettings);
router.put('/platform-settings', updatePlatformSettings);
router.get('/overview-campus-images', getOverviewCampusImages);
router.post('/overview-campus-images', uploadOverviewCampusImage);
router.put('/overview-campus-images/:imageId', updateOverviewCampusImage);
router.patch('/overview-campus-images/:imageId/select', selectOverviewCampusImage);
router.delete('/overview-campus-images/:imageId', deleteOverviewCampusImage);

module.exports = router;
