const express = require('express');
const {
  getTimetable,
  createTimetableEntry,
  updateTimetableEntry,
  deleteTimetableEntry,
} = require('../controllers/timetableController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/', getTimetable);
router.post('/', protect, authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'), createTimetableEntry);
router.put('/:id', protect, authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'), updateTimetableEntry);
router.delete('/:id', protect, authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'), deleteTimetableEntry);

module.exports = router;

