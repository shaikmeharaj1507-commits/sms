const express = require('express');
const {
  markClassAttendance,
  getClassAttendance,
  getMyAttendance,
} = require('../controllers/attendanceController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/my-attendance', protect, getMyAttendance);
router.get('/', getClassAttendance);
router.post('/', protect, authorize('TEACHER', 'INSTITUTION_ADMIN', 'PRINCIPAL'), markClassAttendance);

module.exports = router;

