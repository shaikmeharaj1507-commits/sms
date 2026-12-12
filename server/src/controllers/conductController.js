const ConductRecord = require('../models/ConductRecord');
const Student = require('../models/Student');
const { resolveStudentForUser } = require('../utils/resolveStudentForUser');
const { logAudit } = require('../utils/auditLogger');
const { emitRealtimeEvent } = require('../utils/realtimeEvents');

exports.getConductOverview = async (req, res, next) => {
  try {
    const role = String(req.user?.role || '').toUpperCase();

    if (role === 'STUDENT' || role === 'PARENT') {
      const { student, awaitingApproval } = await resolveStudentForUser(req.user);
      if (!student || (role === 'PARENT' && awaitingApproval)) {
        return res.status(200).json({
          success: true,
          awaitingApproval: Boolean(awaitingApproval),
          records: [],
          leaderboard: [],
          student: null,
        });
      }

      const [records, leaderboard] = await Promise.all([
        ConductRecord.find({ studentId: student._id }).sort({ createdAt: -1 }),
        ConductRecord.aggregate([
          ...(student.institutionId ? [{ $match: { institutionId: student.institutionId } }] : []),
          {
            $group: {
              _id: '$house',
              netPoints: { $sum: '$points' },
              meritsCount: { $sum: { $cond: [{ $in: ['$category', ['MERIT', 'ACHIEVEMENT']] }, 1, 0] } },
              warningsCount: { $sum: { $cond: [{ $in: ['$category', ['WARNING', 'DISCIPLINE']] }, 1, 0] } },
            },
          },
          { $sort: { netPoints: -1 } },
        ]),
      ]);

      const netStudentPoints = records.reduce((sum, r) => sum + Number(r.points || 0), 0);
      return res.status(200).json({
        success: true,
        awaitingApproval: false,
        student,
        netStudentPoints,
        records,
        leaderboard: leaderboard.map((row) => ({ house: row._id || 'General', netPoints: row.netPoints, meritsCount: row.meritsCount, warningsCount: row.warningsCount })),
      });
    }

    const matchStage = req.tenantId ? [{ $match: { institutionId: req.tenantId } }] : [];
    const [records, leaderboard, students] = await Promise.all([
      ConductRecord.find().sort({ createdAt: -1 }).limit(100),
      ConductRecord.aggregate([
        ...matchStage,
        {
          $group: {
            _id: '$house',
            netPoints: { $sum: '$points' },
            meritsCount: { $sum: { $cond: [{ $in: ['$category', ['MERIT', 'ACHIEVEMENT']] }, 1, 0] } },
            warningsCount: { $sum: { $cond: [{ $in: ['$category', ['WARNING', 'DISCIPLINE']] }, 1, 0] } },
          },
        },
        { $sort: { netPoints: -1 } },
      ]),
      Student.find({ status: 'Active' }).select('_id studentId name rollNo gradeClass section email parentEmail').sort({ name: 1 }),
    ]);

    res.status(200).json({
      success: true,
      records,
      leaderboard: leaderboard.map((row) => ({ house: row._id || 'General', netPoints: row.netPoints, meritsCount: row.meritsCount, warningsCount: row.warningsCount })),
      students,
    });
  } catch (err) {
    next(err);
  }
};

exports.createConductRecord = async (req, res, next) => {
  try {
    const {
      studentId,
      house = 'General',
      category = 'MERIT',
      points,
      title,
      description = '',
    } = req.body;

    if (!studentId || !title) {
      return res.status(400).json({ success: false, message: 'Student selection and record title are required.' });
    }

    const student = await Student.findById(studentId);
    if (!student) return res.status(404).json({ success: false, message: 'Student not found in this institution.' });

    const validCategory = ['MERIT', 'ACHIEVEMENT', 'WARNING', 'DISCIPLINE'].includes(category) ? category : 'MERIT';
    const isPositive = validCategory === 'MERIT' || validCategory === 'ACHIEVEMENT';
    const rawPts = Number(points);
    const resolvedPoints = Number.isNaN(rawPts)
      ? (isPositive ? 5 : -5)
      : (isPositive ? Math.abs(rawPts) : -Math.abs(rawPts));

    const record = await ConductRecord.create({
      studentId: student._id,
      studentName: student.name,
      studentEmail: String(student.email || '').toLowerCase().trim(),
      parentEmail: String(student.parentEmail || '').toLowerCase().trim(),
      gradeClass: student.gradeClass || '',
      section: student.section || '',
      house,
      category: validCategory,
      points: resolvedPoints,
      title: String(title).trim(),
      description: String(description || '').trim(),
      recordedByName: req.user?.name || 'Faculty',
      recordedByRole: req.user?.role || 'TEACHER',
      recordedByEmail: String(req.user?.email || '').toLowerCase().trim(),
    });

    await logAudit({
      actor: req.user?.name || 'Faculty',
      actorEmail: req.user?.email,
      actorRole: req.user?.role,
      action: `LOG_CONDUCT_${validCategory}`,
      resource: `${student.name}: ${record.title} (${resolvedPoints >= 0 ? '+' : ''}${resolvedPoints} pts)`,
      req,
    });

    emitRealtimeEvent({
      event: 'conduct_updated',
      roles: ['TEACHER', 'WARDEN', 'PRINCIPAL', 'INSTITUTION_ADMIN'],
      emails: [student.email, student.parentEmail].filter(Boolean),
      data: { action: 'CONDUCT_RECORDED', recordId: record._id, studentName: student.name, category: validCategory, points: resolvedPoints },
    });

    res.status(201).json({
      success: true,
      message: `${validCategory} logged for ${student.name} (${resolvedPoints >= 0 ? '+' : ''}${resolvedPoints} pts).`,
      record,
    });
  } catch (err) {
    next(err);
  }
};

exports.acknowledgeConductRecord = async (req, res, next) => {
  try {
    const { student, awaitingApproval } = await resolveStudentForUser(req.user);
    if (!student || awaitingApproval) {
      return res.status(403).json({ success: false, message: 'Approved parent linkage is required to acknowledge conduct entries.' });
    }

    const record = await ConductRecord.findById(req.params.id);
    if (!record) return res.status(404).json({ success: false, message: 'Conduct record not found.' });
    if (String(record.studentId) !== String(student._id)) {
      return res.status(403).json({ success: false, message: 'You can only acknowledge records belonging to your linked student.' });
    }

    record.parentAcknowledged = true;
    record.parentAcknowledgedAt = new Date();
    record.parentComment = String(req.body?.parentComment || '').trim();
    await record.save();

    emitRealtimeEvent({
      event: 'conduct_updated',
      roles: ['TEACHER', 'WARDEN', 'PRINCIPAL', 'INSTITUTION_ADMIN'],
      emails: [record.recordedByEmail].filter(Boolean),
      data: { action: 'PARENT_ACKNOWLEDGED', recordId: record._id },
    });

    res.status(200).json({ success: true, message: 'Conduct notice acknowledged cleanly.', record });
  } catch (err) {
    next(err);
  }
};
