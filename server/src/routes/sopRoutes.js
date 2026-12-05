const express = require('express');
const { protect, authorize } = require('../middleware/authMiddleware');
const { getSop, saveSop } = require('../controllers/sopController');

const router = express.Router();
router.use(protect, authorize('INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER', 'STUDENT', 'PARENT', 'ACCOUNTANT', 'LIBRARIAN', 'WARDEN'));
router.get('/', getSop);
router.put('/', authorize('INSTITUTION_ADMIN', 'PRINCIPAL'), saveSop);
module.exports = router;
