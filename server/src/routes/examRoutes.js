const express = require('express');
const router = express.Router();
const examController = require('../controllers/examController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { requireFeature } = require('../middleware/featureMiddleware');

const EXAM_MANAGE_ROLES = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'EXAM_CONTROLLER', 'TEACHER'];
const CONTROLLER_ROLES = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'EXAM_CONTROLLER'];

router.use(protect);

router.get('/', examController.getExams);
router.post('/', authorize(...EXAM_MANAGE_ROLES), examController.createExam);
router.put('/:id', authorize(...EXAM_MANAGE_ROLES), examController.updateExam);
router.delete('/:id', authorize(...EXAM_MANAGE_ROLES), examController.deleteExam);

router.get('/results', examController.getExamResults);
router.post('/results', authorize(...EXAM_MANAGE_ROLES), examController.createExamResult);
router.put('/results/:id', authorize(...EXAM_MANAGE_ROLES), examController.updateExamResult);
router.delete('/results/:id', authorize(...EXAM_MANAGE_ROLES), examController.deleteExamResult);

// Exam Controller Suite (Feature-gated)
router.get('/controller/dashboard', requireFeature('EXAM_SUITE'), authorize(...CONTROLLER_ROLES), examController.getControllerDashboard);
router.get('/slots', requireFeature('EXAM_SUITE'), examController.getExamSlots);
router.post('/slots', requireFeature('EXAM_SUITE'), authorize(...CONTROLLER_ROLES), examController.createExamSlot);
router.patch('/slots/:id', requireFeature('EXAM_SUITE'), authorize(...CONTROLLER_ROLES), examController.updateExamSlotStatus);
router.put('/slots/:id', requireFeature('EXAM_SUITE'), authorize(...CONTROLLER_ROLES), examController.updateExamSlotStatus);
router.delete('/slots/:id', requireFeature('EXAM_SUITE'), authorize(...CONTROLLER_ROLES), examController.deleteExamSlot);
router.patch('/batches/publish', requireFeature('EXAM_SUITE'), authorize(...CONTROLLER_ROLES), examController.publishResultBatch);

module.exports = router;
