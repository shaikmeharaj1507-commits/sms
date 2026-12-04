const mongoose = require('mongoose');
const Institution = require('../models/Institution');
const InstitutionSetting = require('../models/InstitutionSetting');
const SubscriptionPlan = require('../models/SubscriptionPlan');
const User = require('../models/User');
const Student = require('../models/Student');
const Teacher = require('../models/Teacher');
const { buildInstitutionBranding } = require('../utils/tenantScope');
const { logAudit } = require('../utils/auditLogger');

const ensureInstitutionSettings = async (institution) => {
  if (!institution?._id) return null;
  let setting = await InstitutionSetting.findOne({ institutionId: institution._id });
  if (!setting) {
    setting = await InstitutionSetting.create({
      institutionId: institution._id,
      institutionName: institution.name || '',
      institutionCode: institution.code || '',
      logo: institution.logo || '',
      address: institution.address || '',
      contactPhone: institution.phone || '',
      contactEmail: institution.email || '',
      website: institution.website || '',
      affiliation: institution.affiliation || '',
    });
  }
  return setting;
};

exports.verifyInstitutionCode = async (req, res, next) => {
  try {
    const code = String(req.params.code || '').trim().toUpperCase();
    if (!code) {
      return res.status(400).json({ success: false, message: 'Institution code is required.' });
    }

    const institution = await Institution.findOne({ code });
    if (!institution) {
      return res.status(404).json({ success: false, message: `No institution found with code '${code}'.` });
    }

    if (institution.isActive === false) {
      return res.status(403).json({
        success: false,
        code: 'INSTITUTION_SUSPENDED',
        message: 'Access for this institution is currently suspended.',
      });
    }

    const setting = await InstitutionSetting.findOne({ institutionId: institution._id });
    const branding = buildInstitutionBranding(institution, setting);

    res.status(200).json({
      success: true,
      institution: {
        _id: institution._id,
        name: branding.name,
        code: branding.code,
        type: branding.type,
        logo: branding.logo,
        address: branding.address,
      },
    });
  } catch (error) {
    next(error);
  }
};

exports.getPublicInstitutions = async (req, res, next) => {
  try {
    const institutions = await Institution.find({ isActive: { $ne: false } })
      .select('_id name code type logo address')
      .sort({ name: 1 });

    res.status(200).json({
      success: true,
      count: institutions.length,
      institutions,
    });
  } catch (error) {
    next(error);
  }
};

exports.getInstitutions = async (req, res, next) => {
  try {
    if (req.user?.role !== 'SUPER_ADMIN') {
      const ownInst = req.institution || (await Institution.findById(req.user?.institutionId));
      if (!ownInst) {
        return res.status(200).json({ success: true, count: 0, institutions: [] });
      }
      const setting = await ensureInstitutionSettings(ownInst);
      return res.status(200).json({
        success: true,
        count: 1,
        institutions: [{ ...ownInst.toObject(), branding: buildInstitutionBranding(ownInst, setting) }],
      });
    }

    const institutions = await Institution.find().sort({ createdAt: -1 });
    const instIds = institutions.map((i) => i._id);

    const [settings, studentCounts, teacherCounts, userCounts, adminUsers] = await Promise.all([
      InstitutionSetting.find({ institutionId: { $in: instIds } }),
      Student.aggregate([{ $match: { institutionId: { $in: instIds } } }, { $group: { _id: '$institutionId', count: { $sum: 1 } } }]),
      Teacher.aggregate([{ $match: { institutionId: { $in: instIds } } }, { $group: { _id: '$institutionId', count: { $sum: 1 } } }]),
      User.aggregate([{ $match: { institutionId: { $in: instIds } } }, { $group: { _id: '$institutionId', count: { $sum: 1 } } }]),
      User.find({ institutionId: { $in: instIds }, role: 'INSTITUTION_ADMIN' }).select('_id name email phone isActive institutionId createdAt'),
    ]);

    const settingMap = new Map(settings.map((s) => [String(s.institutionId), s]));
    const studentMap = new Map(studentCounts.map((s) => [String(s._id), s.count]));
    const teacherMap = new Map(teacherCounts.map((t) => [String(t._id), t.count]));
    const userMap = new Map(userCounts.map((u) => [String(u._id), u.count]));
    const adminsMap = new Map();
    for (const adm of adminUsers) {
      const k = String(adm.institutionId);
      if (!adminsMap.has(k)) adminsMap.set(k, []);
      adminsMap.get(k).push(adm);
    }

    const enriched = institutions.map((inst) => {
      const idStr = String(inst._id);
      const setting = settingMap.get(idStr);
      return {
        ...inst.toObject(),
        branding: buildInstitutionBranding(inst, setting),
        studentCount: studentMap.get(idStr) || 0,
        teacherCount: teacherMap.get(idStr) || 0,
        userCount: userMap.get(idStr) || 0,
        admins: adminsMap.get(idStr) || [],
      };
    });

    res.status(200).json({
      success: true,
      count: enriched.length,
      institutions: enriched,
    });
  } catch (error) {
    next(error);
  }
};

exports.createInstitution = async (req, res, next) => {
  try {
    const {
      name,
      code,
      type,
      address,
      phone,
      email,
      website,
      affiliation,
      logo,
      academicYear,
      currencySymbol,
      principalName,
      planId,
      planCode,
      billingCycle,
      subscriptionStatus,
      amountPaid,
      paymentReference,
      isActive,
      adminName,
      adminEmail,
      adminPassword,
      adminPhone,
    } = req.body;

    if (!name || !code) {
      return res.status(400).json({
        success: false,
        message: 'Institution name and unique code are required.',
      });
    }

    const normalizedCode = String(code).trim().toUpperCase();
    const existingCode = await Institution.findOne({ code: normalizedCode });
    if (existingCode) {
      return res.status(400).json({
        success: false,
        message: `Institution code '${normalizedCode}' is already registered.`,
      });
    }

    if (adminEmail) {
      const existingAdmin = await User.findOne({ email: String(adminEmail).trim().toLowerCase() });
      if (existingAdmin) {
        return res.status(400).json({
          success: false,
          message: `An account with admin email '${adminEmail}' already exists.`,
        });
      }
      if (!adminPassword || String(adminPassword).length < 6) {
        return res.status(400).json({
          success: false,
          message: 'Initial Institution Admin password must be at least 6 characters.',
        });
      }
    }

    let resolvedPlan = null;
    if (planId && mongoose.Types.ObjectId.isValid(String(planId))) {
      resolvedPlan = await SubscriptionPlan.findById(planId);
    } else if (planCode) {
      resolvedPlan = await SubscriptionPlan.findOne({ code: String(planCode).trim().toUpperCase() });
    }
    const normalizedCycle = ['MONTHLY', 'YEARLY', 'TRIAL', 'CUSTOM'].includes(String(billingCycle || '').toUpperCase())
      ? String(billingCycle).toUpperCase()
      : 'MONTHLY';
    const now = new Date();
    const endDate = new Date(now);
    endDate.setDate(endDate.getDate() + (normalizedCycle === 'YEARLY' ? 365 : 30));

    const institution = await Institution.create({
      name: String(name).trim(),
      code: normalizedCode,
      type: ['SCHOOL', 'COLLEGE'].includes(String(type).toUpperCase()) ? String(type).toUpperCase() : 'SCHOOL',
      address: address ? String(address).trim() : '',
      phone: phone ? String(phone).trim() : '',
      email: email ? String(email).trim() : '',
      website: website ? String(website).trim() : '',
      affiliation: affiliation ? String(affiliation).trim() : '',
      logo: logo || '',
      isActive: isActive !== undefined ? Boolean(isActive) : true,
      planId: resolvedPlan?._id || null,
      planCode: resolvedPlan?.code || (planCode ? String(planCode).trim().toUpperCase() : ''),
      planName: resolvedPlan?.name || '',
      billingCycle: normalizedCycle,
      subscriptionStatus: subscriptionStatus || 'ACTIVE',
      amountPaid:
        amountPaid !== undefined
          ? Number(amountPaid) || 0
          : resolvedPlan
          ? normalizedCycle === 'YEARLY'
            ? resolvedPlan.yearlyPrice
            : resolvedPlan.monthlyPrice
          : 0,
      paymentReference: paymentReference ? String(paymentReference).trim() : '',
      lastPaymentDate: now,
      subscriptionStartDate: now,
      subscriptionEndDate: endDate,
    });

    const setting = await InstitutionSetting.create({
      institutionId: institution._id,
      institutionName: institution.name,
      institutionCode: institution.code,
      logo: institution.logo || '',
      affiliation: institution.affiliation || '',
      principalName: principalName ? String(principalName).trim() : '',
      contactEmail: institution.email || '',
      contactPhone: institution.phone || '',
      address: institution.address || '',
      website: institution.website || '',
      academicYear: academicYear || `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`,
      currencySymbol: currencySymbol || '₹',
    });

    let createdAdmin = null;
    if (adminEmail && adminPassword) {
      createdAdmin = await User.create({
        name: (adminName || `${institution.name} Admin`).trim(),
        email: String(adminEmail).trim().toLowerCase(),
        password: adminPassword,
        role: 'INSTITUTION_ADMIN',
        institutionId: institution._id,
        phone: adminPhone ? String(adminPhone).trim() : '',
        isActive: true,
      });
    }

    await logAudit({
      action: 'INSTITUTION_CREATED',
      actor: req.user,
      resource: `Institution: ${institution.name} (${institution.code})`,
      institutionId: institution._id,
      req,
    }).catch(() => {});

    res.status(201).json({
      success: true,
      message: `Institution '${institution.name}' onboarded successfully.`,
      institution: {
        ...institution.toObject(),
        branding: buildInstitutionBranding(institution, setting),
        studentCount: 0,
        teacherCount: 0,
        userCount: createdAdmin ? 1 : 0,
        admins: createdAdmin
          ? [{ _id: createdAdmin._id, name: createdAdmin.name, email: createdAdmin.email, phone: createdAdmin.phone, isActive: true }]
          : [],
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ success: false, message: 'Duplicate institution code or admin email.' });
    }
    next(error);
  }
};

exports.updateInstitution = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid institution ID.' });
    }

    const institution = await Institution.findById(id);
    if (!institution) {
      return res.status(404).json({ success: false, message: 'Institution not found.' });
    }

    const updatable = [
      'name',
      'code',
      'type',
      'address',
      'phone',
      'email',
      'website',
      'affiliation',
      'logo',
      'isActive',
      'suspendedReason',
      'billingCycle',
      'subscriptionStatus',
      'amountPaid',
      'paymentReference',
    ];
    for (const key of updatable) {
      if (req.body[key] !== undefined) {
        institution[key] = key === 'code' ? String(req.body[key]).trim().toUpperCase() : req.body[key];
      }
    }
    if (req.body.planId && mongoose.Types.ObjectId.isValid(String(req.body.planId))) {
      const plan = await SubscriptionPlan.findById(req.body.planId);
      if (plan) {
        institution.planId = plan._id;
        institution.planCode = plan.code;
        institution.planName = plan.name;
      }
    }
    await institution.save();

    const setting = await InstitutionSetting.findOneAndUpdate(
      { institutionId: institution._id },
      {
        $set: {
          institutionId: institution._id,
          institutionName: institution.name,
          institutionCode: institution.code,
          logo: institution.logo || '',
          address: institution.address || '',
          contactPhone: institution.phone || '',
          contactEmail: institution.email || '',
          website: institution.website || '',
          affiliation: institution.affiliation || '',
        },
      },
      { new: true, upsert: true }
    );

    res.status(200).json({
      success: true,
      message: 'Institution updated successfully.',
      institution: {
        ...institution.toObject(),
        branding: buildInstitutionBranding(institution, setting),
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ success: false, message: 'Institution code already exists.' });
    }
    next(error);
  }
};

exports.toggleInstitutionStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const institution = await Institution.findById(id);
    if (!institution) {
      return res.status(404).json({ success: false, message: 'Institution not found.' });
    }

    const nextState = typeof req.body.isActive === 'boolean' ? req.body.isActive : !institution.isActive;
    institution.isActive = nextState;
    if (!nextState && req.body.suspendedReason !== undefined) {
      institution.suspendedReason = String(req.body.suspendedReason || '');
    } else if (nextState) {
      institution.suspendedReason = '';
    }
    await institution.save();

    await logAudit({
      action: nextState ? 'INSTITUTION_ACTIVATED' : 'INSTITUTION_SUSPENDED',
      actor: req.user,
      resource: `Institution Access: ${institution.name} (${institution.code}) -> ${nextState ? 'ACTIVE' : 'SUSPENDED'}`,
      institutionId: institution._id,
      req,
    }).catch(() => {});

    res.status(200).json({
      success: true,
      message: `${institution.name} access is now ${nextState ? 'ACTIVE' : 'SUSPENDED'}.`,
      institution,
    });
  } catch (error) {
    next(error);
  }
};

exports.getInstitutionAdmins = async (req, res, next) => {
  try {
    const { id } = req.params;
    const admins = await User.find({ institutionId: id, role: 'INSTITUTION_ADMIN' }).select('-password').sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: admins.length, admins });
  } catch (error) {
    next(error);
  }
};

exports.createInstitutionAdmin = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, email, password, phone } = req.body;

    const institution = await Institution.findById(id);
    if (!institution) {
      return res.status(404).json({ success: false, message: 'Institution not found.' });
    }

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Admin name, email, and password are required.' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(400).json({ success: false, message: 'An account with this email already exists.' });
    }

    const admin = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      password,
      role: 'INSTITUTION_ADMIN',
      institutionId: institution._id,
      phone: phone ? String(phone).trim() : '',
      isActive: true,
    });

    await logAudit({
      action: 'INSTITUTION_ADMIN_CREATED',
      actor: req.user,
      resource: `Institution Admin: ${admin.email} (${institution.name})`,
      institutionId: institution._id,
      req,
    }).catch(() => {});

    const adminObj = admin.toObject();
    delete adminObj.password;

    res.status(201).json({
      success: true,
      message: `Institution Admin '${admin.name}' created for ${institution.name}.`,
      admin: adminObj,
    });
  } catch (error) {
    next(error);
  }
};

exports.toggleInstitutionAdminStatus = async (req, res, next) => {
  try {
    const { id, userId } = req.params;
    const admin = await User.findOne({ _id: userId, institutionId: id, role: 'INSTITUTION_ADMIN' }).select('-password');
    if (!admin) {
      return res.status(404).json({ success: false, message: 'Institution admin not found.' });
    }

    admin.isActive = typeof req.body.isActive === 'boolean' ? req.body.isActive : !admin.isActive;
    await admin.save();

    res.status(200).json({
      success: true,
      message: `Admin ${admin.email} is now ${admin.isActive ? 'active' : 'suspended'}.`,
      admin,
    });
  } catch (error) {
    next(error);
  }
};

exports.recordSubscriptionPayment = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid institution ID.' });
    }

    const institution = await Institution.findById(id);
    if (!institution) {
      return res.status(404).json({ success: false, message: 'Institution not found.' });
    }

    const { planId, planCode, billingCycle, amountPaid, paymentReference, activateAccess = true } = req.body;
    let plan = null;
    if (planId && mongoose.Types.ObjectId.isValid(String(planId))) {
      plan = await SubscriptionPlan.findById(planId);
    } else if (planCode) {
      plan = await SubscriptionPlan.findOne({ code: String(planCode).trim().toUpperCase() });
    } else if (institution.planId) {
      plan = await SubscriptionPlan.findById(institution.planId);
    }

    const cycle = ['MONTHLY', 'YEARLY', 'TRIAL', 'CUSTOM'].includes(String(billingCycle || '').toUpperCase())
      ? String(billingCycle).toUpperCase()
      : institution.billingCycle || 'MONTHLY';

    const now = new Date();
    const end = new Date(now);
    end.setDate(end.getDate() + (cycle === 'YEARLY' ? 365 : 30));

    if (plan) {
      institution.planId = plan._id;
      institution.planCode = plan.code;
      institution.planName = plan.name;
    }
    institution.billingCycle = cycle;
    institution.amountPaid =
      amountPaid !== undefined
        ? Number(amountPaid) || 0
        : plan
        ? cycle === 'YEARLY'
          ? plan.yearlyPrice
          : plan.monthlyPrice
        : institution.amountPaid || 0;
    institution.paymentReference = paymentReference ? String(paymentReference).trim() : institution.paymentReference || `PAY-${Date.now().toString().slice(-6)}`;
    institution.lastPaymentDate = now;
    institution.subscriptionStartDate = now;
    institution.subscriptionEndDate = end;
    institution.subscriptionStatus = activateAccess ? 'ACTIVE' : 'PENDING_PAYMENT';
    if (activateAccess) {
      institution.isActive = true;
      institution.suspendedReason = '';
    }

    await institution.save();

    await logAudit({
      action: 'SUBSCRIPTION_PAYMENT_RECORDED',
      actor: req.user,
      resource: `${institution.name} (${institution.code}): ${cycle} ${institution.planName || ''} — ₹${institution.amountPaid}`,
      institutionId: institution._id,
      req,
    }).catch(() => {});

    res.status(200).json({
      success: true,
      message: `Subscription payment recorded & access ${institution.isActive ? 'activated' : 'updated'} for ${institution.name}.`,
      institution,
    });
  } catch (error) {
    next(error);
  }
};
