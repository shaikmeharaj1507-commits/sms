const express = require('express');
const {
  getStudents,
  getMyProfile,
  updateMyProfile,
  getStudentById,
  updateStudentById,
  createStudent,
  deleteStudent,
} = require('../controllers/studentController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();
const ADMIN_ROLES = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'];
const STAFF_ROLES = [...ADMIN_ROLES, 'TEACHER', 'ACCOUNTANT', 'LIBRARIAN', 'WARDEN', 'TRANSPORT_MANAGER'];

router.use(protect);

router.get('/me', getMyProfile);
router.put('/me', updateMyProfile);

router.get('/', authorize(...STAFF_ROLES), getStudents);
router.post('/', authorize(...ADMIN_ROLES), createStudent);
router.get('/:id', getStudentById);
router.put('/:id', authorize(...ADMIN_ROLES), updateStudentById);
router.delete('/:id', authorize(...ADMIN_ROLES), deleteStudent);

module.exports = router;
