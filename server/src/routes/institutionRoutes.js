const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  verifyInstitutionCode,
  getPublicInstitutions,
  getInstitutions,
  getMyEntitlements,
  createInstitution,
  updateInstitution,
  toggleInstitutionStatus,
  getInstitutionAdmins,
  recordSubscriptionPayment,
  updateInstitutionEntitlements,
  requestDemo,
  reviewDemo,
  unlockDemo,
  requestSubscription,
} = require('../controllers/institutionController');
const rateLimit = require('express-rate-limit');
const { z } = require('zod');

const demoRequestLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 5, standardHeaders: true, legacyHeaders: false });
const demoRequestSchema = z.object({
  institutionName: z.string().trim().min(2).max(160),
  institutionCode: z.string().trim().min(3).max(50),
  type: z.enum(['SCHOOL', 'COLLEGE']).optional(),
  gradeRange: z.string().optional(),
  address: z.string().max(500).optional(),
  phone: z.string().max(40).optional(),
  email: z.string().email().max(254).optional(),
  website: z.string().max(200).optional(),
  affiliation: z.string().max(200).optional(),
  name: z.string().trim().min(2).max(120),
  adminEmail: z.string().email().max(254),
  password: z.string().min(8).max(128),
}).strict();
const validateDemoRequest = (req, res, next) => {
  const parsed = demoRequestSchema.safeParse(req.body || {});
  if (!parsed.success) return res.status(400).json({ success: false, message: 'Please check the institution and administrator details.', errors: parsed.error.issues.map(({ path, message }) => ({ field: path.join('.'), message })) });
  req.body = parsed.data;
  next();
};

router.get('/public', getPublicInstitutions);
router.get('/verify-code/:code', verifyInstitutionCode);
router.post('/demo-requests', demoRequestLimiter, validateDemoRequest, requestDemo);

router.use(protect);

router.get('/my-entitlements', getMyEntitlements);
router.post('/subscription-request', authorize('INSTITUTION_ADMIN'), requestSubscription);
router.post('/subscription-request', authorize('INSTITUTION_ADMIN'), requestSubscription);
router.get('/', getInstitutions);
router.post('/', authorize('SUPER_ADMIN'), createInstitution);
router.put('/:id', authorize('SUPER_ADMIN'), updateInstitution);
router.patch('/:id/status', authorize('SUPER_ADMIN'), toggleInstitutionStatus);
router.patch('/:id/subscription', authorize('SUPER_ADMIN'), recordSubscriptionPayment);
router.patch('/:id/entitlements', authorize('SUPER_ADMIN'), updateInstitutionEntitlements);
router.patch('/:id/demo-review', authorize('SUPER_ADMIN'), reviewDemo);
router.patch('/:id/demo-unlock', authorize('SUPER_ADMIN'), unlockDemo);
router.get('/:id/admins', authorize('SUPER_ADMIN'), getInstitutionAdmins);

module.exports = router;
