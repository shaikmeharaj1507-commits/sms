const SubscriptionPlan = require('../models/SubscriptionPlan');
const { realtimeEmitter } = require('../utils/realtimeEvents');
const { logAudit } = require('../utils/auditLogger');
const { getDefaultFeaturesForPlanCode, ALL_FEATURE_KEYS } = require('../utils/planEntitlements');

const DEFAULT_PLANS = [
  {
    name: 'Starter School',
    code: 'STARTER',
    tagline: 'Essential digital campus for growing schools',
    description: 'Core academics, attendance, timetable, parent portal, and fee receipts for a single campus.',
    monthlyPrice: 2999,
    yearlyPrice: 28790,
    currencySymbol: '₹',
    includedStudents: 300,
    includedStaff: 35,
    extraPerStudentMonthly: 12,
    allowedFeatures: getDefaultFeaturesForPlanCode('STARTER'),
    features: [
      'Up to 300 Students & 35 Staff included',
      'Core Academics, Attendance, Timetable & Exams',
      'Teacher Substitution Desk & Student Conduct/Merit Ledger',
      'Fee Invoicing & Custom School Logo Receipts',
      'Parent Approvals & Live Notice Board',
    ],
    badgeText: 'For New Schools',
    isPopular: false,
    isActive: true,
    sortOrder: 1,
  },
  {
    name: 'Growth Campus',
    code: 'GROWTH',
    tagline: 'Complete ERP suite with Finance, Library & Hostel',
    description: 'Full campus automation with library circulation, hostel management, transport routes, and document vault.',
    monthlyPrice: 6999,
    yearlyPrice: 67190,
    currencySymbol: '₹',
    includedStudents: 1200,
    includedStaff: 120,
    extraPerStudentMonthly: 9,
    allowedFeatures: getDefaultFeaturesForPlanCode('GROWTH'),
    features: [
      'Up to 1,200 Students & 120 Staff included',
      'Everything in Starter + Expenses & Scholarships',
      'Library Circulation, Hostel & Mess Management',
      'Transport Manager, Exam Controller & Reception Desk',
      'PTM Scheduler, Digital Smart ID Cards & Online Quizzes/Report Cards',
      'Campus Nurse Infirmary & Verified Document Vault',
    ],
    badgeText: 'Most Popular',
    isPopular: true,
    isActive: true,
    sortOrder: 2,
  },
  {
    name: 'Enterprise Multi-Campus',
    code: 'ENTERPRISE',
    tagline: 'High-scale institutions & multi-school trusts',
    description: 'All modules unlocked with Executive MIS Analytics, Audit Logs, priority cloud SLA, and dedicated onboarding.',
    monthlyPrice: 14999,
    yearlyPrice: 143990,
    currencySymbol: '₹',
    includedStudents: 5000,
    includedStaff: 450,
    extraPerStudentMonthly: 6,
    allowedFeatures: [...ALL_FEATURE_KEYS],
    features: [
      'Up to 5,000 Students & 450 Staff included',
      'All Modules Unlocked (Gate Security, MIS Reports & Audit Logs)',
      'Dedicated Multi-Tenant Data Isolation',
      'Priority Support & Custom Domain Ready',
      'Full Export & Automated Cloud Backups',
    ],
    badgeText: 'Best Value',
    isPopular: false,
    isActive: true,
    sortOrder: 3,
  },
];

const ensureDefaultPlans = async () => {
  const count = await SubscriptionPlan.countDocuments();
  if (count === 0) {
    await SubscriptionPlan.insertMany(DEFAULT_PLANS);
  }
};

const broadcastPlansUpdated = async () => {
  const activePlans = await SubscriptionPlan.find({ isActive: true }).sort({ sortOrder: 1, monthlyPrice: 1 }).lean();
  realtimeEmitter.emit('plans_updated', {
    event: 'plans_updated',
    plans: activePlans,
    timestamp: Date.now(),
  });
};

exports.ensureDefaultPlans = ensureDefaultPlans;

exports.getPublicPlans = async (req, res, next) => {
  try {
    await ensureDefaultPlans();
    const plans = await SubscriptionPlan.find({ isActive: true }).sort({ sortOrder: 1, monthlyPrice: 1 }).lean();
    res.status(200).json({
      success: true,
      count: plans.length,
      plans,
    });
  } catch (err) {
    next(err);
  }
};

exports.streamPlanUpdates = async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  res.flushHeaders?.();

  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);

  const onPlansUpdated = (payload) => {
    res.write(`event: plans_updated\ndata: ${JSON.stringify(payload)}\n\n`);
  };
  const onOverviewCampusUpdated = (payload) => {
    res.write(`event: overview_campus_updated\ndata: ${JSON.stringify(payload)}\n\n`);
  };

  realtimeEmitter.on('plans_updated', onPlansUpdated);
  realtimeEmitter.on('overview_campus_updated', onOverviewCampusUpdated);
  const keepAlive = setInterval(() => {
    res.write(': ping\n\n');
  }, 25000);

  req.on('close', () => {
    clearInterval(keepAlive);
    realtimeEmitter.off('plans_updated', onPlansUpdated);
    realtimeEmitter.off('overview_campus_updated', onOverviewCampusUpdated);
  });
};

exports.getAllPlans = async (req, res, next) => {
  try {
    await ensureDefaultPlans();
    const plans = await SubscriptionPlan.find().sort({ sortOrder: 1, monthlyPrice: 1 }).lean();
    res.status(200).json({
      success: true,
      count: plans.length,
      plans,
    });
  } catch (err) {
    next(err);
  }
};

exports.createPlan = async (req, res, next) => {
  try {
    const {
      name,
      code,
      tagline,
      description,
      monthlyPrice,
      yearlyPrice,
      currencySymbol,
      includedStudents,
      includedStaff,
      extraPerStudentMonthly,
      features,
      badgeText,
      isPopular,
      isActive,
      sortOrder,
    } = req.body;

    if (!name || !code) {
      return res.status(400).json({ success: false, message: 'Package name and unique code are required.' });
    }

    const monthly = Math.max(0, Number(monthlyPrice) || 0);
    const yearly = yearlyPrice !== undefined ? Math.max(0, Number(yearlyPrice) || 0) : Math.round(monthly * 10);

    const plan = await SubscriptionPlan.create({
      name: String(name).trim(),
      code: String(code).trim().toUpperCase(),
      tagline: tagline ? String(tagline).trim() : '',
      description: description ? String(description).trim() : '',
      monthlyPrice: monthly,
      yearlyPrice: yearly,
      currencySymbol: currencySymbol || '₹',
      includedStudents: Math.max(1, Number(includedStudents) || 300),
      includedStaff: Math.max(1, Number(includedStaff) || 40),
      extraPerStudentMonthly: Math.max(0, Number(extraPerStudentMonthly) || 10),
      features: Array.isArray(features)
        ? features.map((f) => String(f).trim()).filter(Boolean)
        : typeof features === 'string'
        ? features.split('\n').map((f) => f.trim()).filter(Boolean)
        : [],
      allowedFeatures: Array.isArray(req.body.allowedFeatures) && req.body.allowedFeatures.length > 0
        ? req.body.allowedFeatures.map((f) => String(f).trim().toUpperCase())
        : getDefaultFeaturesForPlanCode(code),
      badgeText: badgeText ? String(badgeText).trim() : '',
      isPopular: Boolean(isPopular),
      isActive: isActive !== false,
      sortOrder: Number(sortOrder) || 0,
    });

    await broadcastPlansUpdated();

    await logAudit({
      action: 'PLAN_CREATED',
      actor: req.user,
      resource: `Package ${plan.name} (${plan.code}): ${plan.currencySymbol}${plan.monthlyPrice}/mo`,
      req,
    }).catch(() => {});

    res.status(201).json({
      success: true,
      message: `Package '${plan.name}' created successfully.`,
      plan,
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ success: false, message: 'A package with that code already exists.' });
    }
    next(err);
  }
};

exports.updatePlan = async (req, res, next) => {
  try {
    const plan = await SubscriptionPlan.findById(req.params.id);
    if (!plan) {
      return res.status(404).json({ success: false, message: 'Subscription package not found.' });
    }

    const fields = [
      'name',
      'code',
      'tagline',
      'description',
      'monthlyPrice',
      'yearlyPrice',
      'currencySymbol',
      'includedStudents',
      'includedStaff',
      'extraPerStudentMonthly',
      'badgeText',
      'isPopular',
      'isActive',
      'sortOrder',
    ];

    for (const f of fields) {
      if (req.body[f] !== undefined) {
        if (f === 'code') {
          plan[f] = String(req.body[f]).trim().toUpperCase();
        } else if (['monthlyPrice', 'yearlyPrice', 'includedStudents', 'includedStaff', 'extraPerStudentMonthly', 'sortOrder'].includes(f)) {
          plan[f] = Math.max(0, Number(req.body[f]) || 0);
        } else {
          plan[f] = req.body[f];
        }
      }
    }

    if (req.body.features !== undefined) {
      plan.features = Array.isArray(req.body.features)
        ? req.body.features.map((f) => String(f).trim()).filter(Boolean)
        : String(req.body.features)
            .split('\n')
            .map((f) => f.trim())
            .filter(Boolean);
    }

    if (Array.isArray(req.body.allowedFeatures)) {
      plan.allowedFeatures = req.body.allowedFeatures.map((f) => String(f).trim().toUpperCase());
    }

    await plan.save();
    await broadcastPlansUpdated();

    await logAudit({
      action: 'PLAN_UPDATED',
      actor: req.user,
      resource: `Package ${plan.name} (${plan.code}): ${plan.currencySymbol}${plan.monthlyPrice}/mo • ${plan.currencySymbol}${plan.yearlyPrice}/yr`,
      req,
    }).catch(() => {});

    res.status(200).json({
      success: true,
      message: `Package '${plan.name}' updated & published live!`,
      plan,
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ success: false, message: 'Duplicate package code.' });
    }
    next(err);
  }
};

exports.deletePlan = async (req, res, next) => {
  try {
    const plan = await SubscriptionPlan.findByIdAndDelete(req.params.id);
    if (!plan) {
      return res.status(404).json({ success: false, message: 'Subscription package not found.' });
    }

    await broadcastPlansUpdated();

    res.status(200).json({
      success: true,
      message: `Package '${plan.name}' removed.`,
    });
  } catch (err) {
    next(err);
  }
};
