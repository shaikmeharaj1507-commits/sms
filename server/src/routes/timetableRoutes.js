const express = require('express');
const {
  getTimetable,
  createTimetableEntry,
  updateTimetableEntry,
  deleteTimetableEntry,
} = require('../controllers/timetableController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();
router.use(protect);

router.get('/', getTimetable);
router.post('/', authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'), createTimetableEntry);
router.put('/:id', authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'), updateTimetableEntry);
router.delete('/:id', authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'), deleteTimetableEntry);

module.exports = router;

