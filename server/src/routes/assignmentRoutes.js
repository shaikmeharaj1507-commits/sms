const express = require('express');
const {
  getAssignments,
  getAssignmentById,
  getMySubmissions,
  submitAssignment,
  gradeSubmission,
  createAssignment,
  deleteAssignment,
} = require('../controllers/assignmentController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/', getAssignments);
router.get('/my-submissions', protect, getMySubmissions);
router.get('/:id', getAssignmentById);
router.post('/:id/submit', protect, submitAssignment);
router.put('/submissions/:submissionId/grade', protect, authorize('TEACHER', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'SUPER_ADMIN'), gradeSubmission);
router.post('/', protect, authorize('TEACHER', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'SUPER_ADMIN'), createAssignment);
router.delete('/:id', protect, authorize('TEACHER', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'SUPER_ADMIN'), deleteAssignment);

module.exports = router;
