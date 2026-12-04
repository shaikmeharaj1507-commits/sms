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
router.use(protect);

router.get('/', getAssignments);
router.get('/my-submissions', getMySubmissions);
router.get('/:id', getAssignmentById);
router.post('/:id/submit', submitAssignment);
router.put('/submissions/:submissionId/grade', authorize('TEACHER', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'SUPER_ADMIN'), gradeSubmission);
router.post('/', authorize('TEACHER', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'SUPER_ADMIN'), createAssignment);
router.delete('/:id', authorize('TEACHER', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'SUPER_ADMIN'), deleteAssignment);

module.exports = router;
