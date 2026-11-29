const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
  getMetadata,
  checkAllocationConflict,
  createAllocation,
  getAllocations,
  deleteAllocation,
} = require('../controllers/allocationController');

// Metadata route (academic structure: classes, sections per class, subjects)
router.get('/meta', getMetadata);

// Conflict checking endpoint
router.get('/check', checkAllocationConflict);

// Main allocation endpoints
router.route('/')
  .get(getAllocations)
  .post(protect, createAllocation);

router.route('/:id')
  .delete(protect, deleteAllocation);

module.exports = router;

