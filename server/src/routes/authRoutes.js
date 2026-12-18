const express = require('express');
const { register, login, refreshToken, logout, getMe, forgotPassword, resetPassword, updateProfile } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const rateLimit = require('express-rate-limit');
const { z } = require('zod');

const router = express.Router();
const validateBody = (schema) => (req, res, next) => {
  const parsed = schema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      message: 'Request validation failed.',
      errors: parsed.error.issues.map(({ path, message }) => ({ field: path.join('.'), message })),
    });
  }
  req.body = parsed.data;
  return next();
};
const registerSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(254),
  password: z.string().min(6).max(128),
  role: z.string().optional(),
  phone: z.string().trim().max(40).optional(),
  institutionCode: z.string().trim().max(50).optional(),
  institutionId: z.string().trim().max(50).optional(),
}).passthrough();
const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
  portal: z.string().max(40).optional(),
}).passthrough();
const recoverySchema = z.object({ email: z.string().trim().email().max(254) }).passthrough();
const resetSchema = z.object({ token: z.string().min(1).max(500), newPassword: z.string().min(6).max(128) }).passthrough();
const refreshSchema = z.object({ refreshToken: z.string().max(5000).optional() }).passthrough();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 25,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
});
const refreshLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  standardHeaders: true,
  legacyHeaders: false,
});
const recoveryLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 5, standardHeaders: true, legacyHeaders: false });
const registrationLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false });

router.post('/register', registrationLimiter, validateBody(registerSchema), register);
router.post('/login', loginLimiter, validateBody(loginSchema), login);
router.post('/refresh-token', refreshLimiter, validateBody(refreshSchema), refreshToken);
router.post('/logout', protect, logout);
router.post('/forgot-password', recoveryLimiter, validateBody(recoverySchema), forgotPassword);
router.post('/reset-password', recoveryLimiter, validateBody(resetSchema), resetPassword);
router.get('/me', protect, getMe);
router.put('/profile', protect, updateProfile);

module.exports = router;
