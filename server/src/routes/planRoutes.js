const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  getPublicPlans,
  streamPlanUpdates,
  getAllPlans,
  createPlan,
  updatePlan,
  deletePlan,
} = require('../controllers/planController');

router.get('/public', getPublicPlans);
router.get('/stream', streamPlanUpdates);

router.use(protect, authorize('SUPER_ADMIN'));

router.get('/', getAllPlans);
router.post('/', createPlan);
router.put('/:id', updatePlan);
router.delete('/:id', deletePlan);

module.exports = router;
