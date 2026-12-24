const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  verifyInstitutionCode,
  getPublicInstitutions,
  getPublicCampusImage,
  getInstitutions,
  getMyEntitlements,
  createInstitution,
  updateInstitution,
  updateCampusImage,
  removeCampusImage,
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
const { DEMO_POLICY_VERSION, DEMO_POLICY } = require('../utils/demoTerms');

const demoRequestLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 5, standardHeaders: true, legacyHeaders: false });
const optionalText = (max) => z.preprocess(
  (value) => typeof value === 'string' && value.trim() === '' ? undefined : value,
  z.string().trim().max(max).optional(),
);
const optionalEmail = z.preprocess(
  (value) => typeof value === 'string' && value.trim() === '' ? undefined : value,
  z.string().trim().email().max(254).optional(),
);
const demoRequestSchema = z.object({
  institutionName: z.string().trim().min(2).max(160),
  institutionCode: z.string().trim().min(3).max(50).transform((value) => value.toUpperCase()),
  type: z.enum(['SCHOOL', 'COLLEGE']).optional(),
  gradeRange: optionalText(40),
  address: optionalText(500),
  phone: optionalText(40),
  email: optionalEmail,
  website: optionalText(200),
  affiliation: optionalText(200),
  name: z.string().trim().min(2).max(120),
  adminEmail: z.string().trim().email().max(254),
  password: z.string().min(8).max(128),
  policyVersion: z.string().min(1).max(40),
  privacyAccepted: z.literal(true),
  demoTermsAccepted: z.literal(true),
  representativeConfirmed: z.literal(true),
}).strict();
const validateDemoRequest = (req, res, next) => {
  const parsed = demoRequestSchema.safeParse(req.body || {});
  if (!parsed.success) return res.status(400).json({ success: false, message: 'Some application details need attention. Review the fields shown and try again.', errors: parsed.error.issues.map(({ path, message }) => ({ field: path.join('.'), message })) });
  req.body = parsed.data;
  next();
};

router.get('/demo-terms', (_req, res) => res.status(200).json({ success: true, policyVersion: DEMO_POLICY_VERSION, effectiveDate: '2026-12-13', sections: DEMO_POLICY }));
router.get('/public', getPublicInstitutions);
router.get('/public/campus-image', getPublicCampusImage);
router.get('/verify-code/:code', verifyInstitutionCode);
router.post('/demo-requests', demoRequestLimiter, validateDemoRequest, requestDemo);

router.use(protect);

router.get('/my-entitlements', getMyEntitlements);
router.put('/campus-image', authorize('SUPER_ADMIN'), updateCampusImage);
router.delete('/campus-image', authorize('SUPER_ADMIN'), removeCampusImage);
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
