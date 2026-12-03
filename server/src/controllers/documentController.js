const VaultDocument = require('../models/VaultDocument');
const Student = require('../models/Student');
const { logAudit } = require('../utils/auditLogger');

exports.getDocuments = async (req, res, next) => {
  try {
    const userRole = req.user?.role;
    const userEmail = (req.user?.email || '').toLowerCase().trim();

    let query = {};
    if (userRole === 'STUDENT') {
      const student = await Student.findOne({ email: userEmail });
      if (student) {
        query = {
          $or: [
            { studentEmail: userEmail },
            { studentRoll: student.rollNo },
            { studentName: { $regex: `^${student.name.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&')}$`, $options: 'i' } },
          ],
        };
      } else {
        query = { studentEmail: userEmail };
      }
    }

    const docs = await VaultDocument.find(query).sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: docs.length, data: docs, documents: docs });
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

    const count = await VaultDocument.countDocuments();
    const prefix = isUploaded ? 'DOC-U' : 'DOC';
    const docId = `${prefix}-${500 + count + 1}`;
    const hash = `SHA256: ${Math.random().toString(36).substring(2, 8).toUpperCase()}...${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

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
