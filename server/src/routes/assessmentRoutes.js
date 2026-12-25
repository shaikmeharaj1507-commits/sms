const express = require('express');
const router = express.Router();
const assessmentPlusController = require('../controllers/assessmentPlusController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { requireFeature } = require('../middleware/featureMiddleware');

const FACULTY_ROLES = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER', 'EXAM_CONTROLLER'];

router.use(protect, requireFeature('ASSESSMENT_PLUS'));

router.get('/overview', authorize(...FACULTY_ROLES, 'STUDENT', 'PARENT'), assessmentPlusController.getAssessmentsOverview);
router.post('/quizzes', authorize(...FACULTY_ROLES), assessmentPlusController.createQuiz);
router.patch('/quizzes/:id/status', authorize(...FACULTY_ROLES), assessmentPlusController.updateQuizStatus);
router.post('/quizzes/:id/submit', authorize('STUDENT'), assessmentPlusController.submitQuizAttempt);
router.get('/report-cards', authorize(...FACULTY_ROLES, 'STUDENT', 'PARENT'), assessmentPlusController.getReportCardsWorkspace);
router.patch('/report-cards/subjects/rename', authorize(...FACULTY_ROLES), assessmentPlusController.renameReportCardSubjectColumn);
router.put('/report-cards/:studentId', authorize(...FACULTY_ROLES), assessmentPlusController.upsertOfficialReportCard);
router.get('/report-card/:studentId', authorize(...FACULTY_ROLES, 'STUDENT', 'PARENT'), assessmentPlusController.getReportCardData);
router.get('/report-card', authorize(...FACULTY_ROLES, 'STUDENT', 'PARENT'), assessmentPlusController.getReportCardData);

module.exports = router;
