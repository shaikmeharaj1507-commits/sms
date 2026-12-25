const mongoose = require('mongoose');
const InstitutionSop = require('../models/InstitutionSop');
const Institution = require('../models/Institution');
const InstitutionSetting = require('../models/InstitutionSetting');
const { getTenantId } = require('../utils/tenantScope');
const { emitRealtimeEvent } = require('../utils/realtimeEvents');

const DEFAULT_SOP = `1. Attendance and punctuality\nStudents and staff should follow the published school timetable. Attendance records must be entered accurately and reviewed by the responsible teacher. Report corrections through the school office.\n\n2. Student safety and safeguarding\nTreat every student with respect. Report safety, bullying, health, or safeguarding concerns promptly to the designated school leader. Visitors must follow the school's check-in rules and remain with their host.\n\n3. Academic integrity\nStudents must submit their own work and follow examination instructions. Staff must protect assessment materials and enter marks against the correct student and examination.\n\n4. Privacy and records\nUse student, family, staff, attendance, and results information only for school purposes. Share records only with authorized people and keep account credentials private.\n\n5. Communication and requests\nUse the school communication channels for notices and requests. Route leave, outpass, fee, library, transport, and hostel matters to the role responsible for that service. Keep communication respectful and factual.\n\n6. Staff responsibilities\nAdministrators maintain institution settings and accounts. Principals oversee academic and school operations. Teachers maintain class records. Support staff handle only the services assigned to their role.\n\n7. Emergencies and incidents\nFollow the school's emergency instructions, contact the appropriate school authority, and record incidents through the approved school process.`;

const emitSopUpdated = (tenantId, action, data = {}) => {
  emitRealtimeEvent({
    event: 'sop_updated',
    roles: ['*'],
    institutionId: tenantId,
    data: { action, ...data },
  });
};

exports.getSop = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req) || req.user?.institutionId;
    if (!tenantId) return res.status(403).json({ success: false, message: 'Your account is not assigned to an institution.' });
    const [sop, institution, settings] = await Promise.all([
      InstitutionSop.findOne({ institutionId: tenantId }).lean(),
      Institution.findById(tenantId).select('name logo address').lean(),
      InstitutionSetting.findOne({ institutionId: tenantId }).select('institutionName logo address').lean(),
    ]);
    res.json({ success: true, data: {
      title: sop?.title || 'School Standard Operating Procedures',
      content: sop?.content || DEFAULT_SOP,
      rules: Array.isArray(sop?.rules) ? sop.rules : [],
      updatedAt: sop?.updatedAt || null,
      updatedBy: sop?.updatedBy || '',
      institution: { name: settings?.institutionName || institution?.name || 'Institution', logo: settings?.logo || institution?.logo || '', address: settings?.address || institution?.address || '' },
    } });
  } catch (error) { next(error); }
};

exports.saveSop = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req) || req.user?.institutionId;
    if (!tenantId || !mongoose.Types.ObjectId.isValid(String(tenantId))) return res.status(403).json({ success: false, message: 'Your account is not assigned to an institution.' });
    const title = String(req.body.title || '').trim();
    const content = String(req.body.content || '').trim();
    if (!title || !content) return res.status(400).json({ success: false, message: 'A title and SOP content are required.' });
    if (title.length > 160 || content.length > 50000) return res.status(400).json({ success: false, message: 'The title or SOP content is too long.' });
    const data = await InstitutionSop.findOneAndUpdate({ institutionId: tenantId }, { $set: {
      title, content, updatedBy: req.user?.name || req.user?.email || '', updatedByRole: req.user?.role || '', institutionId: tenantId,
    } }, { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true });
    emitSopUpdated(tenantId, 'SAVE_SOP');
    res.json({ success: true, message: 'School SOP saved & synced across all portals.', data });
  } catch (error) { next(error); }
};

exports.addSopRule = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req) || req.user?.institutionId;
    if (!tenantId || !mongoose.Types.ObjectId.isValid(String(tenantId))) return res.status(403).json({ success: false, message: 'Your account is not assigned to an institution.' });
    const title = String(req.body.title || '').trim();
    const category = String(req.body.category || 'General').trim() || 'General';
    const description = String(req.body.description || '').trim();
    if (!title || !description) return res.status(400).json({ success: false, message: 'Rule heading and rule details are required.' });

    const actor = req.user?.name || req.user?.email || 'Admin';
    const sop = await InstitutionSop.findOneAndUpdate(
      { institutionId: tenantId },
      {
        $setOnInsert: {
          title: 'School Standard Operating Procedures',
          content: DEFAULT_SOP,
          institutionId: tenantId,
        },
        $set: {
          updatedBy: actor,
          updatedByRole: req.user?.role || '',
        },
        $push: {
          rules: {
            title,
            category,
            description,
            updatedBy: actor,
            updatedAt: new Date(),
          },
        },
      },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
    );
    emitSopUpdated(tenantId, 'ADD_RULE', { title });
    res.status(201).json({ success: true, message: `Rule "${title}" added & synced across all roles.`, data: sop });
  } catch (error) { next(error); }
};

exports.updateSopRule = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req) || req.user?.institutionId;
    if (!tenantId) return res.status(403).json({ success: false, message: 'Your account is not assigned to an institution.' });
    const { ruleId } = req.params;
    const title = String(req.body.title || '').trim();
    const category = String(req.body.category || 'General').trim() || 'General';
    const description = String(req.body.description || '').trim();
    if (!title || !description) return res.status(400).json({ success: false, message: 'Rule heading and rule details are required.' });

    const actor = req.user?.name || req.user?.email || 'Admin';
    const sop = await InstitutionSop.findOne({ institutionId: tenantId });
    if (!sop) return res.status(404).json({ success: false, message: 'School SOP record not found.' });
    const rule = sop.rules.id(ruleId);
    if (!rule) return res.status(404).json({ success: false, message: 'Rule not found.' });

    rule.title = title;
    rule.category = category;
    rule.description = description;
    rule.updatedBy = actor;
    rule.updatedAt = new Date();
    sop.updatedBy = actor;
    sop.updatedByRole = req.user?.role || '';
    await sop.save();

    emitSopUpdated(tenantId, 'UPDATE_RULE', { ruleId });
    res.json({ success: true, message: `Rule "${title}" updated across all portals.`, data: sop });
  } catch (error) { next(error); }
};

exports.deleteSopRule = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req) || req.user?.institutionId;
    if (!tenantId) return res.status(403).json({ success: false, message: 'Your account is not assigned to an institution.' });
    const { ruleId } = req.params;
    const actor = req.user?.name || req.user?.email || 'Admin';
    const sop = await InstitutionSop.findOneAndUpdate(
      { institutionId: tenantId },
      { $pull: { rules: { _id: ruleId } }, $set: { updatedBy: actor, updatedByRole: req.user?.role || '' } },
      { new: true }
    );
    if (!sop) return res.status(404).json({ success: false, message: 'School SOP record not found.' });
    emitSopUpdated(tenantId, 'DELETE_RULE', { ruleId });
    res.json({ success: true, message: 'Rule removed & synced across all roles.', data: sop });
  } catch (error) { next(error); }
};
