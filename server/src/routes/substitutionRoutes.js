const express = require('express');
const router = express.Router();
const substitutionController = require('../controllers/substitutionController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { requireFeature } = require('../middleware/featureMiddleware');

router.use(protect, requireFeature('SUBSTITUTION_DESK'));

router.get('/overview', authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER', 'STUDENT'), substitutionController.getSubstitutionsOverview);
router.get('/suggestions', authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'), substitutionController.getSubstitutionSuggestions);
router.post('/', authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'), substitutionController.assignSubstitution);
router.patch('/:id/status', authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER'), substitutionController.updateSubstitutionStatus);

module.exports = router;
