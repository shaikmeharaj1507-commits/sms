const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  getLeaves,
  getLeaveRecipients,
  applyForLeave,
  updateLeaveStatus,
  deleteLeave,
} = require('../controllers/leaveController');

router.use(protect);
router.use(authorize('INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER', 'STUDENT', 'WARDEN'));

router.get('/recipients', getLeaveRecipients);

router.route('/')
  .get(getLeaves)
  .post(applyForLeave);

// Status update (Approve/Reject/Cancel)
router.route('/:id/status')
  .patch(updateLeaveStatus);

router.route('/:id')
  .delete(deleteLeave);

module.exports = router;

