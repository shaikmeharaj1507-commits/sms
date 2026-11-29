const express = require('express');
const {
  getAssignments,
  createAssignment,
  deleteAssignment,
} = require('../controllers/assignmentController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/', getAssignments);
router.post('/', protect, authorize('TEACHER', 'INSTITUTION_ADMIN', 'PRINCIPAL'), createAssignment);
router.delete('/:id', protect, authorize('TEACHER', 'INSTITUTION_ADMIN', 'PRINCIPAL'), deleteAssignment);

module.exports = router;

