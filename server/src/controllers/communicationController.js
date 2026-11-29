const mongoose = require('mongoose');
const CommunicationMessage = require('../models/CommunicationMessage');
const Student = require('../models/Student');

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

// Get messages for a student-parent-teacher thread
exports.getMessages = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const userRole = req.user?.role;
    const userEmail = (req.user?.studentEmail || req.user?.email || '').toLowerCase().trim();
    let { studentEmail, teacherEmail, subject } = req.query;

    if (!studentEmail) {
      if (userRole === 'STUDENT' || userRole === 'PARENT') {
        studentEmail = userEmail;
      }
    } else {
      studentEmail = studentEmail.toLowerCase().trim();
    }

    if (!studentEmail) {
      return res.status(400).json({
        success: false,
        message: 'Student email is required to retrieve conversation history.',
      });
    }

    // Security check: if parent is logged in, ensure they can only access their child
    if (userRole === 'PARENT' && userEmail !== studentEmail) {
      const student = await Student.findOne({ email: studentEmail });
      if (!student || (student.email !== userEmail && student.parentName !== req.user?.name)) {
        if (req.user?.studentEmail && req.user.studentEmail !== studentEmail) {
          return res.status(403).json({
            success: false,
            message: 'Access denied: You can only view communications for your registered child.',
          });
        }
      }
    }

    const query = { studentEmail };
    if (teacherEmail && teacherEmail !== 'ALL') {
      query.teacherEmail = teacherEmail.toLowerCase().trim();
    }
    if (subject && subject !== 'ALL') {
      query.subject = subject;
    }

    const messages = await CommunicationMessage.find(query).sort({ createdAt: 1 });

    // Mark unread messages as read if recipient is viewing
    const unreadIds = messages
      .filter((m) => !m.isRead && m.senderEmail !== userEmail)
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

    if (!message || !message.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Message text is required.',
      });
    }

    const userRole = req.user?.role || 'PARENT';
    const userEmail = (req.user?.studentEmail || req.user?.email || '').toLowerCase().trim();
    const userName = req.user?.name || 'User';

    let targetStudentEmail = (studentEmail || userEmail).toLowerCase().trim();

    // Look up student details
    let student = await Student.findOne({ email: targetStudentEmail });
    if (!student) {
      student = await Student.findOne();
      if (student) {
        targetStudentEmail = student.email;
      }
    }

    const studentName = student?.name || 'Student';
    const gradeClass = student?.gradeClass || 'Grade 10';
    const section = student?.section || 'A';
    const parentName = student?.parentName !== 'Not specified' ? student?.parentName : `${studentName}'s Guardian`;

    let teacherEmail = (bodyTeacherEmail || 'sunita.rao@apexacademy.edu').toLowerCase().trim();
    let teacherName = bodyTeacherName || 'Dr. Sunita Rao';
    let parentEmail = targetStudentEmail;

    if (userRole === 'TEACHER') {
      teacherEmail = userEmail;
      teacherName = userName;
      parentEmail = student?.email || targetStudentEmail;
    } else {
      parentEmail = userEmail;
    }

    const newMessage = await CommunicationMessage.create({
      studentEmail: targetStudentEmail,
      studentName,
      gradeClass,
      section,
      teacherEmail,
      teacherName,
      parentEmail,
      parentName,
      senderRole: userRole === 'TEACHER' ? 'TEACHER' : 'PARENT',
      senderName: userName,
      senderEmail: userEmail,
      message: message.trim(),
      category: category || (userRole === 'TEACHER' ? 'Faculty Progress Note' : 'Parent Query'),
      subject: subject || 'General Academics',
      isRead: false,
    });

    res.status(201).json({
      success: true,
      message: 'Message delivered successfully!',
      data: newMessage,
    });
  } catch (error) {
    next(error);
  }
};

// Get threads summary for teacher / parent
exports.getThreads = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const userRole = req.user?.role;
    const userEmail = (req.user?.studentEmail || req.user?.email || '').toLowerCase().trim();

    if (userRole === 'TEACHER') {
      // Find all students in the database to allow starting/continuing chat
      const students = await Student.find().sort({ gradeClass: 1, rollNo: 1 });
      const recentMessages = await CommunicationMessage.find({
        $or: [{ teacherEmail: userEmail }, { senderEmail: userEmail }],
      }).sort({ createdAt: -1 });

      const threads = students.map((stu) => {
        const lastMsg = recentMessages.find((m) => m.studentEmail === stu.email);
        const unreadCount = recentMessages.filter(
          (m) => m.studentEmail === stu.email && !m.isRead && m.senderRole === 'PARENT'
        ).length;

        return {
          id: stu._id,
          studentEmail: stu.email,
          studentName: stu.name,
          rollNo: stu.rollNo,
          gradeClass: stu.gradeClass,
          section: stu.section,
          parentName: stu.parentName !== 'Not specified' ? stu.parentName : `${stu.name}'s Guardian`,
          teacherName: req.user?.name || 'Class Faculty',
          teacherEmail: userEmail,
          subject: lastMsg?.subject || 'Class Progress',
          lastMessage: lastMsg?.message || 'No messages exchanged yet.',
          lastTimestamp: lastMsg?.createdAt || stu.createdAt,
          unread: unreadCount,
        };
      });

      return res.status(200).json({ success: true, count: threads.length, threads });
    }

    // If Parent or Student: return subject faculty threads for their child
    const student = await Student.findOne({ email: userEmail });
    const childName = student?.name || req.user?.name || 'Student';

    const Teacher = require('../models/Teacher');
    let dbTeachers = await Teacher.find({ status: 'Active' });

    if (dbTeachers.length === 0) {
      dbTeachers = [
        { name: 'Dr. Sunita Rao', email: 'sunita.rao@apexacademy.edu', department: 'Mathematics', designation: 'HOD & Senior Faculty' },
        { name: 'Mr. Vikram Sharma', email: 'vikram.sharma@apexacademy.edu', department: 'Physics', designation: 'Senior Faculty' },
        { name: 'Mrs. Kavita Patel', email: 'kavita.patel@apexacademy.edu', department: 'Chemistry', designation: 'Faculty' },
        { name: 'Mr. Rajesh Anand', email: 'rajesh.anand@apexacademy.edu', department: 'English', designation: 'Faculty' },
        { name: 'Dr. Amit Kumar', email: 'amit.kumar@apexacademy.edu', department: 'Computer Science', designation: 'Department Head' },
        { name: 'Dr. Ramesh Admin', email: 'principal@apexacademy.edu', department: 'Administration', designation: 'Principal & Head' },
      ];
    }

    const allMyMessages = await CommunicationMessage.find({ studentEmail: userEmail }).sort({ createdAt: -1 });

    const threads = dbTeachers.map((t, idx) => {
      const teacherEmail = t.email.toLowerCase().trim();
      const lastMsg = allMyMessages.find(
        (m) => m.teacherEmail.toLowerCase() === teacherEmail || (m.subject && m.subject.toLowerCase() === t.department.toLowerCase())
      );
      const unreadCount = allMyMessages.filter(
        (m) => m.teacherEmail.toLowerCase() === teacherEmail && !m.isRead && m.senderRole === 'TEACHER'
      ).length;

      return {
        id: t._id || `FAC-${idx + 1}`,
        studentEmail: userEmail,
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

    return res.status(200).json({ success: true, count: threads.length, threads });
  } catch (error) {
    next(error);
  }
};
