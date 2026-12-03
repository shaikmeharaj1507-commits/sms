const express = require('express');
const { getTeachers, createTeacher, getTeacherById, deleteTeacher } = require('../controllers/teacherController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();
const ADMIN_ROLES = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'];

router.use(protect);

router.get('/', getTeachers);
router.post('/', authorize(...ADMIN_ROLES), createTeacher);
router.get('/:id', getTeacherById);
router.delete('/:id', authorize(...ADMIN_ROLES), deleteTeacher);

module.exports = router;
