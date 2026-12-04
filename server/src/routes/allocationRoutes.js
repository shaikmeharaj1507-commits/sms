const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const ADMIN_ROLES = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'];
const {
  getMetadata,
  checkAllocationConflict,
  createAllocation,
  getAllocations,
  deleteAllocation,
} = require('../controllers/allocationController');

// Metadata route (academic structure: classes, sections per class, subjects)
router.get('/meta', protect, getMetadata);

// Conflict checking endpoint
router.get('/check', protect, checkAllocationConflict);

// Main allocation endpoints
router.route('/')
  .get(protect, getAllocations)
  .post(protect, authorize(...ADMIN_ROLES), createAllocation);

router.route('/:id')
  .delete(protect, authorize(...ADMIN_ROLES), deleteAllocation);

module.exports = router;

