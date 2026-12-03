const express = require('express');
const router = express.Router();
const academicController = require('../controllers/academicController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.get('/departments', academicController.getDepartments);
router.post('/departments', protect, authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'), academicController.createDepartment);
router.delete('/departments/:id', protect, authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'), academicController.deleteDepartment);

router.get('/classes', academicController.getClasses);
router.post('/classes', protect, authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'), academicController.createClass);
router.delete('/classes/:id', protect, authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'), academicController.deleteClass);

router.get('/subjects', academicController.getSubjects);
router.post('/subjects', protect, authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'), academicController.createSubject);
router.delete('/subjects/:id', protect, authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'), academicController.deleteSubject);

module.exports = router;
