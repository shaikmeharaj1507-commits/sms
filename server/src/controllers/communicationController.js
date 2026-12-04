const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const EventEmitter = require('events');
const CommunicationMessage = require('../models/CommunicationMessage');
const Student = require('../models/Student');
const Teacher = require('../models/Teacher');
const User = require('../models/User');
const RefreshSession = require('../models/RefreshSession');
const { resolveStudentForUser, escapeRegex } = require('../utils/resolveStudentForUser');
const { getAccessSecret } = require('../config/jwt');

const chatEmitter = new EventEmitter();
chatEmitter.setMaxListeners(100);

const checkDbConnection = (res) => {
  if (mongoose.connection.readyState !== 1) {
    res.status(503).json({
      success: false,
      message: 'Database is currently disconnected.',
    });
    return false;
  }
  return true;
};

// Real-time Server-Sent Events (SSE) stream for live Parent-Teacher messaging
exports.streamMessages = async (req, res) => {
  try {
    const rawToken =
      req.query.token ||
      (req.headers.authorization && req.headers.authorization.startsWith('Bearer')
        ? req.headers.authorization.split(' ')[1]
        : null);

    if (!rawToken) {
      return res.status(401).json({ success: false, message: 'Authentication token required.' });
    }

    const decoded = jwt.verify(String(rawToken), getAccessSecret());
    const user = await User.findById(decoded.id).select('-password');
    if (!user) {
      return res.status(401).json({ success: false, message: 'User not found.' });
    }
    if (!decoded.sid || !(await RefreshSession.exists({
      sessionId: decoded.sid,
      userId: user._id,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    }))) {
      return res.status(401).json({ success: false, message: 'Session is invalid or has expired.' });
    }

    const reqUser = user.toObject();
    const role = String(reqUser.role || '').toUpperCase();
    const userEmail = String(reqUser.email || '').toLowerCase().trim();
    const userInstId = reqUser.institutionId ? String(reqUser.institutionId) : null;

    let allowedStudentEmail = null;
    if (role === 'PARENT' || role === 'STUDENT') {
      const { student, awaitingApproval } = await resolveStudentForUser(reqUser);
      if (!awaitingApproval && student && (!userInstId || String(student.institutionId || '') === userInstId)) {
        allowedStudentEmail = String(student.email || '').toLowerCase().trim();
      }
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);

    const onNewMessage = (msg) => {
      if (role !== 'SUPER_ADMIN') {
        const msgInstId = msg.institutionId ? String(msg.institutionId) : null;
        if (!userInstId || !msgInstId || msgInstId !== userInstId) return;
      }
      const msgStudentEmail = String(msg.studentEmail || '').toLowerCase().trim();
      const msgTeacherEmail = String(msg.teacherEmail || '').toLowerCase().trim();

      const canReceive =
        role === 'INSTITUTION_ADMIN' ||
        role === 'SUPER_ADMIN' ||
        role === 'PRINCIPAL' ||
        (role === 'TEACHER' && (msgTeacherEmail === userEmail || !msgTeacherEmail || String(msg.senderEmail || '').toLowerCase() === userEmail || msg.senderRole === 'PARENT')) ||
        ((role === 'PARENT' || role === 'STUDENT') && allowedStudentEmail && msgStudentEmail === allowedStudentEmail);

      if (canReceive) {
        res.write(`event: message\ndata: ${JSON.stringify(msg)}\n\n`);
      }
    };

    chatEmitter.on('new_message', onNewMessage);
    const heartbeat = setInterval(() => {
      res.write(`: heartbeat\n\n`);
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      chatEmitter.off('new_message', onNewMessage);
      res.end();
    });
  } catch {
    if (!res.headersSent) {
      res.status(401).json({ success: false, message: 'Invalid stream token.' });
    }
  }
};

// Get messages for a student-parent-teacher thread
exports.getMessages = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const userRole = String(req.user?.role || '').toUpperCase();
    const userEmail = String(req.user?.email || '').toLowerCase().trim();
    let { studentEmail, teacherEmail, subject } = req.query;

    if (userRole === 'PARENT' || userRole === 'STUDENT') {
      const { student, awaitingApproval } = await resolveStudentForUser(req.user);
      if (awaitingApproval || !student) {
        return res.status(200).json({ success: true, awaitingApproval: true, count: 0, messages: [] });
      }
      const allowedEmail = String(student.email || '').toLowerCase().trim();
      if (studentEmail && studentEmail.toLowerCase().trim() !== allowedEmail) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: You can only view communications for your registered child.',
        });
      }
      studentEmail = allowedEmail;
    } else if (studentEmail) {
      studentEmail = String(studentEmail).toLowerCase().trim();
    }

    if (!studentEmail) {
      return res.status(400).json({
        success: false,
        message: 'Student email is required to retrieve conversation history.',
      });
    }

    const query = {
      studentEmail: { $regex: new RegExp(`^${escapeRegex(studentEmail)}$`, 'i') },
    };
    if (teacherEmail && teacherEmail !== 'ALL') {
      query.teacherEmail = { $regex: new RegExp(`^${escapeRegex(String(teacherEmail).trim())}$`, 'i') };
    }
    if (subject && subject !== 'ALL') {
      query.subject = subject;
    }

    const messages = await CommunicationMessage.find(query).sort({ createdAt: 1 });

    // Mark unread messages as read when recipient views thread
    const unreadIds = messages
      .filter((m) => !m.isRead && String(m.senderEmail || '').toLowerCase().trim() !== userEmail)
      .map((m) => m._id);

    if (unreadIds.length > 0) {
      await CommunicationMessage.updateMany(
        { _id: { $in: unreadIds } },
        { $set: { isRead: true } }
      ).catch(() => {});
    }

    res.status(200).json({
      success: true,
      count: messages.length,
      messages,
    });
  } catch (error) {
    next(error);
  }
};

// Send a new parent-teacher communication message
exports.sendMessage = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const {
      studentEmail,
      message,
      category,
      subject,
      teacherEmail: bodyTeacherEmail,
      teacherName: bodyTeacherName,
    } = req.body;

    if (!message || !String(message).trim()) {
      return res.status(400).json({
        success: false,
        message: 'Message text is required.',
      });
    }

    const userRole = String(req.user?.role || 'PARENT').toUpperCase();
    const userEmail = String(req.user?.email || '').toLowerCase().trim();
    const userName = req.user?.name || 'User';

    let student = null;
    if (userRole === 'PARENT' || userRole === 'STUDENT') {
      const resolved = await resolveStudentForUser(req.user);
      if (resolved.awaitingApproval || !resolved.student) {
        return res.status(403).json({
          success: false,
          message: 'Your parent account must be approved and linked to your child by Administration before messaging.',
        });
      }
      student = resolved.student;
    } else {
      const requestedEmail = String(studentEmail || '').toLowerCase().trim();
      if (!requestedEmail) {
        return res.status(400).json({ success: false, message: 'Student selection is required.' });
      }
      student = await Student.findOne({
        email: { $regex: new RegExp(`^${escapeRegex(requestedEmail)}$`, 'i') },
      });
      if (!student) {
        return res.status(404).json({ success: false, message: 'Target student not found.' });
      }
    }

    const targetStudentEmail = String(student.email || '').toLowerCase().trim();
    const studentName = student.name || 'Student';
    const gradeClass = student.gradeClass || '';
    const section = student.section || '';
    const parentName = student.parentName && student.parentName !== 'Not specified' ? student.parentName : `${studentName}'s Guardian`;

    const isStaffSender = ['TEACHER', 'INSTITUTION_ADMIN', 'SUPER_ADMIN'].includes(userRole);
    if (!bodyTeacherEmail && !isStaffSender) {
      return res.status(400).json({
        success: false,
        message: 'Please select a teacher to message.',
      });
    }

    let linkedParentUser = await User.findOne({
      role: 'PARENT',
      $or: [
        { linkedStudentId: student._id },
        ...(student.parentEmail ? [{ email: student.parentEmail.toLowerCase().trim() }] : []),
      ],
    }).lean().catch(() => null);

    const registeredParentEmail = String(student.parentEmail || linkedParentUser?.email || '').toLowerCase().trim();

    if (isStaffSender && (req.body.verifyStudentEmail !== undefined || req.body.verifyParentEmail !== undefined)) {
      const checkStu = String(req.body.verifyStudentEmail || '').toLowerCase().trim();
      const checkPar = String(req.body.verifyParentEmail || '').toLowerCase().trim();

      if (!targetStudentEmail || checkStu !== targetStudentEmail) {
        return res.status(400).json({
          success: false,
          message: 'Student email verification failed: entered email does not match this student record.',
        });
      }
      if (!registeredParentEmail) {
        return res.status(400).json({
          success: false,
          message: 'No registered parent email found for this student. Update the student profile with a parent email first.',
        });
      }
      if (checkPar !== registeredParentEmail) {
        return res.status(400).json({
          success: false,
          message: 'Parent email verification failed: entered email does not match the registered parent email.',
        });
      }
    }

    let teacherEmail = String(bodyTeacherEmail || '').toLowerCase().trim();
    let teacherName = bodyTeacherName || 'Faculty Member';
    let parentEmail = registeredParentEmail || targetStudentEmail;

    if (isStaffSender) {
      teacherEmail = userEmail;
      teacherName = userName;
    } else {
      parentEmail = userEmail;
      if (teacherEmail && !bodyTeacherName) {
        const tch = await Teacher.findOne({
          email: { $regex: new RegExp(`^${escapeRegex(teacherEmail)}$`, 'i') },
        }).lean();
        if (tch?.name) teacherName = tch.name;
      }
    }

    const senderRole =
      userRole === 'TEACHER'
        ? 'TEACHER'
        : userRole === 'INSTITUTION_ADMIN' || userRole === 'SUPER_ADMIN'
        ? 'INSTITUTION_ADMIN'
        : 'PARENT';

    const newMessage = await CommunicationMessage.create({
      studentEmail: targetStudentEmail,
      studentName,
      gradeClass,
      section,
      teacherEmail,
      teacherName,
      parentEmail,
      parentName,
      senderRole,
      senderName: userName,
      senderEmail: userEmail,
      message: String(message).trim(),
      category: category || (isStaffSender ? 'Faculty Progress Note' : 'Parent Query'),
      subject: subject || 'General Academics',
      isRead: false,
    });

    chatEmitter.emit('new_message', newMessage.toObject ? newMessage.toObject() : newMessage);

    res.status(201).json({
      success: true,
      message: 'Message delivered successfully!',
      data: newMessage,
    });
  } catch (error) {
    next(error);
  }
};

// Lookup student by Roll No for staff parent communication & email verification
exports.lookupStudentForMessaging = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const rawRoll = String(req.query.rollNo || req.query.q || '').trim();
    if (!rawRoll) {
      return res.status(400).json({ success: false, message: 'Roll number is required.' });
    }

    const esc = escapeRegex(rawRoll);
    let student = await Student.findOne({
      $or: [
        { rollNo: { $regex: new RegExp(`^${esc}$`, 'i') } },
        { studentId: { $regex: new RegExp(`^${esc}$`, 'i') } },
      ],
    }).lean();

    if (!student) {
      student = await Student.findOne({
        $or: [
          { rollNo: { $regex: new RegExp(esc, 'i') } },
          { name: { $regex: new RegExp(esc, 'i') } },
        ],
      }).lean();
    }

    if (!student) {
      return res.status(404).json({ success: false, message: `No student found matching roll number "${rawRoll}".` });
    }

    const parentUser = await User.findOne({
      role: 'PARENT',
      $or: [
        { linkedStudentId: student._id },
        ...(student.parentEmail ? [{ email: student.parentEmail.toLowerCase().trim() }] : []),
      ],
    }).select('name email parentApproved isActive').lean();

    const parentEmail = String(student.parentEmail || parentUser?.email || '').toLowerCase().trim();

    return res.status(200).json({
      success: true,
      student: {
        _id: student._id,
        studentId: student.studentId,
        rollNo: student.rollNo || '',
        name: student.name,
        email: String(student.email || '').toLowerCase().trim(),
        gradeClass: student.gradeClass || '',
        section: student.section || '',
        studentType: student.studentType || 'Day Scholar',
        parentName: student.parentName && student.parentName !== 'Not specified' ? student.parentName : (parentUser?.name || `${student.name}'s Parent`),
        parentEmail,
        parentApproved: Boolean(parentUser ? parentUser.parentApproved !== false : parentEmail),
      },
    });
  } catch (error) {
    next(error);
  }
};

// Get threads summary for teacher / admin / parent
exports.getThreads = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const userRole = String(req.user?.role || '').toUpperCase();
    const userEmail = String(req.user?.email || '').toLowerCase().trim();

    if (['TEACHER', 'INSTITUTION_ADMIN', 'SUPER_ADMIN'].includes(userRole)) {
      const [students, parentUsers] = await Promise.all([
        Student.find().sort({ gradeClass: 1, rollNo: 1 }).lean(),
        User.find({ role: 'PARENT' }).select('name email linkedStudentId linkedStudentEmail parentApproved').lean(),
      ]);
      const messageFilter =
        userRole === 'TEACHER'
          ? { $or: [{ teacherEmail: userEmail }, { senderEmail: userEmail }] }
          : {};
      const recentMessages = await CommunicationMessage.find(messageFilter).sort({ createdAt: -1 });

      const threads = students.map((stu) => {
        const stuEmail = String(stu.email || '').toLowerCase().trim();
        const linkedParent = parentUsers.find(
          (p) =>
            (p.linkedStudentId && String(p.linkedStudentId) === String(stu._id)) ||
            (p.linkedStudentEmail && String(p.linkedStudentEmail).toLowerCase().trim() === stuEmail) ||
            (stu.parentEmail && String(p.email).toLowerCase().trim() === String(stu.parentEmail).toLowerCase().trim())
        );
        const resolvedParentEmail = String(stu.parentEmail || linkedParent?.email || '').toLowerCase().trim();
        const lastMsg = recentMessages.find((m) => String(m.studentEmail || '').toLowerCase().trim() === stuEmail);
        const unreadCount = recentMessages.filter(
          (m) => String(m.studentEmail || '').toLowerCase().trim() === stuEmail && !m.isRead && m.senderRole === 'PARENT'
        ).length;

        return {
          id: stu._id,
          studentEmail: stu.email,
          studentName: stu.name,
          rollNo: stu.rollNo,
          gradeClass: stu.gradeClass,
          section: stu.section,
          parentName: stu.parentName && stu.parentName !== 'Not specified' ? stu.parentName : (linkedParent?.name || `${stu.name}'s Guardian`),
          parentEmail: resolvedParentEmail,
          parentVerified: Boolean(stuEmail && resolvedParentEmail),
          teacherName: req.user?.name || 'Class Faculty',
          teacherEmail: userEmail,
          subject: lastMsg?.subject || 'Parent Communication',
          lastMessage: lastMsg?.message || 'No messages exchanged yet.',
          lastTimestamp: lastMsg?.createdAt || stu.createdAt,
          unread: unreadCount,
        };
      });

      return res.status(200).json({ success: true, count: threads.length, threads });
    }

    // If Parent or Student: resolve ONLY their approved linked child
    const { student, awaitingApproval } = await resolveStudentForUser(req.user);
    if (awaitingApproval || !student) {
      return res.status(200).json({
        success: true,
        awaitingApproval: true,
        count: 0,
        threads: [],
      });
    }

    const childEmail = String(student.email || '').toLowerCase().trim();
    const childName = student.name || 'Student';
    const dbTeachers = await Teacher.find({ status: 'Active' });

    const allMyMessages = await CommunicationMessage.find({
      studentEmail: { $regex: new RegExp(`^${escapeRegex(childEmail)}$`, 'i') },
    }).sort({ createdAt: -1 });

    const threads = dbTeachers.map((t, idx) => {
      const teacherEmail = String(t.email || '').toLowerCase().trim();
      const lastMsg = allMyMessages.find(
        (m) =>
          String(m.teacherEmail || '').toLowerCase().trim() === teacherEmail ||
          (m.subject && t.department && m.subject.toLowerCase() === t.department.toLowerCase())
      );
      const unreadCount = allMyMessages.filter(
        (m) => String(m.teacherEmail || '').toLowerCase().trim() === teacherEmail && !m.isRead && m.senderRole === 'TEACHER'
      ).length;

      return {
        id: t._id || `FAC-${idx + 1}`,
        studentEmail: childEmail,
        studentName: childName,
        teacherName: t.name,
        teacherEmail: t.email,
        subject: t.department || 'General Academics',
        designation: t.designation || 'Faculty Member',
        lastMessage: lastMsg?.message || `Connect with ${t.name} regarding ${t.department}`,
        lastTimestamp: lastMsg?.createdAt || new Date(),
        unread: unreadCount,
      };
    });

    return res.status(200).json({ success: true, awaitingApproval: false, count: threads.length, threads });
  } catch (error) {
    next(error);
  }
};
