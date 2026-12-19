const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

async function ensureMultiTenantBootstrap() {
  if (mongoose.connection.readyState !== 1) return;

  const Institution = require('../models/Institution');
  const InstitutionSetting = require('../models/InstitutionSetting');
  const User = require('../models/User');
  const TransportVehicle = require('../models/TransportVehicle');
  const TransportRoute = require('../models/TransportRoute');
  const Student = require('../models/Student');
  const Teacher = require('../models/Teacher');
  const { ensureDefaultPlans } = require('../controllers/planController');

  await ensureDefaultPlans().catch((err) => {
    console.warn('[MultiTenantBootstrap] Plan seed note:', err.message);
  });

  // Always drop legacy non-tenant global unique indexes that block multi-school BUS-01 / route / student / teacher creation
  await TransportVehicle.collection.dropIndex('vehicleCode_1').catch(() => {});
  await TransportRoute.collection.dropIndex('routeName_1').catch(() => {});
  await Student.collection.dropIndex('studentId_1').catch(() => {});
  await Student.collection.dropIndex('email_1').catch(() => {});
  await Teacher.collection.dropIndex('teacherId_1').catch(() => {});
  await Teacher.collection.dropIndex('email_1').catch(() => {});

  const [orphanUserCount, orphanSettingCount, instCount] = await Promise.all([
    User.countDocuments({
      role: { $ne: 'SUPER_ADMIN' },
      $or: [{ institutionId: { $exists: false } }, { institutionId: null }],
    }),
    InstitutionSetting.countDocuments({
      $or: [{ institutionId: { $exists: false } }, { institutionId: null }],
    }),
    Institution.countDocuments(),
  ]);

  let defaultInst = await Institution.findOne().sort({ createdAt: 1 });
  const legacySetting = await InstitutionSetting.findOne({
    $or: [{ institutionId: { $exists: false } }, { institutionId: null }],
  });

  if (!defaultInst && (orphanUserCount > 0 || orphanSettingCount > 0 || instCount === 0)) {
    defaultInst = await Institution.create({
      name: legacySetting?.institutionName || 'Primary Campus Institution',
      code: (legacySetting?.institutionCode || 'DEFAULT-01').toUpperCase(),
      type: 'SCHOOL',
      address: legacySetting?.address || '',
      phone: legacySetting?.contactPhone || '',
      email: legacySetting?.contactEmail || '',
      website: legacySetting?.website || '',
      affiliation: legacySetting?.affiliation || '',
      logo: legacySetting?.logo || '',
      isActive: true,
    });
    console.log(`[MultiTenantBootstrap] Created baseline institution: ${defaultInst.name} (${defaultInst.code})`);
  }

  if (defaultInst) {
    if (legacySetting && !legacySetting.institutionId) {
      legacySetting.institutionId = defaultInst._id;
      if (!legacySetting.institutionName) legacySetting.institutionName = defaultInst.name;
      if (!legacySetting.institutionCode) legacySetting.institutionCode = defaultInst.code;
      await legacySetting.save();
    } else {
      const hasSetting = await InstitutionSetting.findOne({ institutionId: defaultInst._id });
      if (!hasSetting) {
        await InstitutionSetting.create({
          institutionId: defaultInst._id,
          institutionName: defaultInst.name,
          institutionCode: defaultInst.code,
          logo: defaultInst.logo || '',
          address: defaultInst.address || '',
          contactPhone: defaultInst.phone || '',
          contactEmail: defaultInst.email || '',
          website: defaultInst.website || '',
          affiliation: defaultInst.affiliation || '',
        });
      }
    }

    if (orphanUserCount > 0) {
      await User.updateMany(
        {
          role: { $ne: 'SUPER_ADMIN' },
          $or: [{ institutionId: { $exists: false } }, { institutionId: null }],
        },
        { $set: { institutionId: defaultInst._id } }
      );
    }

    const modelsDir = path.resolve(__dirname, '../models');
    for (const file of fs.readdirSync(modelsDir).sort()) {
      if (!file.endsWith('.js')) continue;
      const Model = require(path.join(modelsDir, file));
      if (!Model || !Model.schema) continue;

      if (file !== 'User.js' && Model.schema.path('institutionId')) {
        await Model.updateMany(
          { $or: [{ institutionId: { $exists: false } }, { institutionId: null }] },
          { $set: { institutionId: defaultInst._id } }
        );
      }

      if (orphanUserCount > 0 || orphanSettingCount > 0) {
        try {
          await Model.syncIndexes();
        } catch (idxErr) {
          console.warn(`[MultiTenantBootstrap] syncIndexes note on ${Model.modelName}: ${idxErr.message}`);
        }
      }
    }
  }
}

module.exports = { ensureMultiTenantBootstrap };
