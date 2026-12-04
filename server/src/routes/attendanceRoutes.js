const express = require('express');
const {
  markClassAttendance,
  getClassAttendance,
  getAttendanceDatesSummary,
  getMyAttendance,
} = require('../controllers/attendanceController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();
router.use(protect);

router.get('/my-attendance', getMyAttendance);
router.get('/dates', authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER'), getAttendanceDatesSummary);
router.get('/', authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER'), getClassAttendance);
router.post('/', authorize('TEACHER', 'INSTITUTION_ADMIN', 'PRINCIPAL'), markClassAttendance);

module.exports = router;

