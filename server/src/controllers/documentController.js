const crypto = require('crypto');
const VaultDocument = require('../models/VaultDocument');
const Student = require('../models/Student');
const Institution = require('../models/Institution');
const InstitutionSetting = require('../models/InstitutionSetting');
const { buildInstitutionBranding, getTenantId } = require('../utils/tenantScope');
const { resolveStudentForUser } = require('../utils/resolveStudentForUser');
const { logAudit } = require('../utils/auditLogger');

const DOCUMENT_ADMIN_ROLES = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'];

exports.getDocuments = async (req, res, next) => {
  try {
    const userRole = req.user?.role;
    const userEmail = (req.user?.email || '').toLowerCase().trim();
    if (!DOCUMENT_ADMIN_ROLES.includes(userRole) && !['STUDENT', 'PARENT'].includes(userRole)) {
      return res.status(403).json({ success: false, message: 'You are not authorized to view student documents.' });
    }

    let query = {};
    if (userRole === 'STUDENT' || userRole === 'PARENT') {
      const { student, awaitingApproval } = await resolveStudentForUser(req.user);
      if (!student || (userRole === 'PARENT' && awaitingApproval)) {
        return res.status(200).json({ success: true, awaitingApproval: userRole === 'PARENT', count: 0, data: [], documents: [] });
      }
      const studentEmail = String(student.email || userEmail).toLowerCase().trim();
      const conditions = [{ studentEmail }];
      if (student.rollNo) conditions.push({ studentRoll: student.rollNo });
      query = { $or: conditions };
    }

    const tenantId = getTenantId(req);
    const [docs, inst, setting] = await Promise.all([
      VaultDocument.find(query).sort({ createdAt: -1 }),
      tenantId ? (req.institution ? Promise.resolve(req.institution) : Institution.findById(tenantId)) : Promise.resolve(null),
      tenantId ? InstitutionSetting.findOne({ institutionId: tenantId }) : Promise.resolve(null),
    ]);
    const branding = tenantId ? buildInstitutionBranding(inst, setting) : null;
    res.status(200).json({ success: true, count: docs.length, data: docs, documents: docs, institution: branding });
  } catch (err) {
    next(err);
  }
};

exports.createDocument = async (req, res, next) => {
  try {
    const {
      docName,
      category,
      studentName,
      studentRoll,
      studentEmail,
      verifiedBy,
      isUploaded,
      fileName,
      fileSize,
      fileType,
      fileData,
    } = req.body;

    if (!docName || !studentName) {
      return res.status(400).json({ success: false, message: 'Document title and student name are required.' });
    }

    if (isUploaded) {
      const data = String(fileData || '');
      const match = data.match(/^data:([^;,]+);base64,([A-Za-z0-9+/=]+)$/);
      if (!match || !fileName || !fileType || !Number.isFinite(Number(fileSize)) || Number(fileSize) <= 0 || Number(fileSize) > 10 * 1024 * 1024) {
        return res.status(400).json({ success: false, message: 'Upload a valid file smaller than 10 MB.' });
      }
      if (Buffer.from(match[2], 'base64').length > 10 * 1024 * 1024) {
        return res.status(400).json({ success: false, message: 'Upload a valid file smaller than 10 MB.' });
      }
    }

    const docId = `DOC-${crypto.randomUUID()}`;
    const hashInput = isUploaded
      ? Buffer.from(String(fileData).split(',')[1], 'base64')
      : Buffer.from(JSON.stringify({ docName: docName.trim(), studentName: studentName.trim(), studentRoll: studentRoll || '', issueDate: new Date().toISOString().slice(0, 10) }));
    const hash = `SHA256:${crypto.createHash('sha256').update(hashInput).digest('hex')}`;

    // Try finding studentEmail if not provided
    let resolvedEmail = (studentEmail || '').toLowerCase().trim();
    if (!resolvedEmail && studentRoll) {
      const stu = await Student.findOne({ rollNo: studentRoll.trim() });
      if (stu?.email) resolvedEmail = stu.email;
    }

    const doc = await VaultDocument.create({
      docId,
      docName: docName.trim(),
      category: category || 'Official Certificate',
      studentName: studentName.trim(),
      studentRoll: (studentRoll || '').trim(),
      studentEmail: resolvedEmail,
      issueDate: new Date().toISOString().split('T')[0],
      verifiedBy: verifiedBy || (req.user?.name ? `${req.user.name} (${req.user.role})` : 'Registrar Office'),
      hash,
      status: 'VERIFIED',
      isUploaded: Boolean(isUploaded),
      fileName,
      fileSize,
      fileType,
      fileData,
    });

    await logAudit({
      actor: req.user?.name || 'Registrar',
      actorEmail: req.user?.email,
      actorRole: req.user?.role,
      action: isUploaded ? 'UPLOAD_DOCUMENT' : 'ISSUE_CERTIFICATE',
      resource: `${doc.docId}: ${doc.docName} for ${doc.studentName}`,
      req,
    });

    res.status(201).json({ success: true, message: 'Document stored in vault successfully!', data: doc });
  } catch (err) {
    next(err);
  }
};

exports.deleteDocument = async (req, res, next) => {
  try {
    const doc = await VaultDocument.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: 'Document not found.' });
    res.status(200).json({ success: true, message: 'Document deleted from vault.' });
  } catch (err) {
    next(err);
  }
};
