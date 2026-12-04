const express = require('express');
const router = express.Router();
const academicController = require('../controllers/academicController');
const { protect, authorize } = require('../middleware/authMiddleware');
router.use(protect);

router.get('/departments', academicController.getDepartments);
router.post('/departments', authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'), academicController.createDepartment);
router.delete('/departments/:id', authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'), academicController.deleteDepartment);

router.get('/classes', academicController.getClasses);
router.post('/classes', authorize('TEACHER', 'SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'), academicController.createClass);
router.post('/sections/bulk', authorize('TEACHER', 'SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'), academicController.createSectionsByStrength);
router.put('/classes/:id', authorize('TEACHER', 'SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'), academicController.updateClass);
router.delete('/classes/:id', authorize('TEACHER', 'SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'), academicController.deleteClass);

router.get('/subjects', academicController.getSubjects);
router.post('/subjects', authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'), academicController.createSubject);
router.delete('/subjects/:id', authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'), academicController.deleteSubject);

module.exports = router;
