const express = require('express');
const { protect, authorize } = require('../middleware/authMiddleware');
const { getSop, saveSop, addSopRule, updateSopRule, deleteSopRule } = require('../controllers/sopController');

const router = express.Router();
const ALL_CAMPUS_ROLES = [
  'SUPER_ADMIN',
  'INSTITUTION_ADMIN',
  'PRINCIPAL',
  'TEACHER',
  'STUDENT',
  'PARENT',
  'ACCOUNTANT',
  'LIBRARIAN',
  'WARDEN',
  'TRANSPORT_MANAGER',
  'EXAM_CONTROLLER',
  'RECEPTIONIST',
  'NURSE',
  'SECURITY',
];

router.use(protect, authorize(...ALL_CAMPUS_ROLES));
router.get('/', getSop);
router.put('/', authorize('INSTITUTION_ADMIN', 'PRINCIPAL'), saveSop);
router.post('/rules', authorize('INSTITUTION_ADMIN', 'PRINCIPAL'), addSopRule);
router.put('/rules/:ruleId', authorize('INSTITUTION_ADMIN', 'PRINCIPAL'), updateSopRule);
router.delete('/rules/:ruleId', authorize('INSTITUTION_ADMIN', 'PRINCIPAL'), deleteSopRule);
module.exports = router;
