const express = require('express');
const router = express.Router();
const examController = require('../controllers/examController');
const { protect, authorize } = require('../middleware/authMiddleware');
router.use(protect);

router.get('/', examController.getExams);
router.post('/', authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER'), examController.createExam);
router.put('/:id', authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER'), examController.updateExam);
router.delete('/:id', authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER'), examController.deleteExam);

router.get('/results', examController.getExamResults);
router.post('/results', authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER'), examController.createExamResult);
router.delete('/results/:id', authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER'), examController.deleteExamResult);

module.exports = router;
