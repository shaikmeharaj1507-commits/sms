const Student = require('../models/Student');
const User = require('../models/User');

const escapeRegex = (val = '') => String(val).replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&');

/**
 * Strictly resolve the Student record associated with an authenticated STUDENT or PARENT user.
 * - For STUDENT: matches by student.email === user.email.
 * - For PARENT: requires explicit Admin approval (parentApproved === true) and returns ONLY
 *   their linked student (linkedStudentId, linkedStudentEmail, Student.parentUserId, or Student.parentEmail).
 *   Never falls back to another random student.
 */
const resolveStudentForUser = async (reqUser) => {
  if (!reqUser) {
    return { student: null, awaitingApproval: false };
  }

  const role = String(reqUser.role || '').toUpperCase();
  const userEmail = String(reqUser.email || '').toLowerCase().trim();

  if (role === 'STUDENT') {
    if (!userEmail) return { student: null, awaitingApproval: false };
    const student = await Student.findOne({
      email: { $regex: new RegExp(`^${escapeRegex(userEmail)}$`, 'i') },
    });
    return { student, awaitingApproval: false };
  }

  if (role === 'PARENT') {
    const dbUser = await User.findById(reqUser._id).lean().catch(() => null);

    // Check explicit approval flag and explicit review status if User is natively a PARENT account
    const isNativeParent = dbUser?.role === 'PARENT' || reqUser.role === 'PARENT';
    const approvalStatus =
      dbUser?.parentApprovalStatus ||
      (dbUser ? (dbUser.parentApproved !== false ? 'APPROVED' : 'PENDING') : 'APPROVED');
    const approvalMeta = {
      approvalStatus,
      approvalRemark: dbUser?.parentApprovalRemark || '',
      reviewedBy: dbUser?.parentReviewedBy || '',
    };
    const isApproved = dbUser
      ? dbUser.parentApproved !== false && approvalStatus !== 'REJECTED'
      : true;

    // 1. Check linkedStudentId on Parent User
    if (dbUser?.linkedStudentId) {
      if (!isApproved) {
        return { student: null, awaitingApproval: true, ...approvalMeta };
      }
      const linked = await Student.findById(dbUser.linkedStudentId);
      if (linked) {
        return { student: linked, awaitingApproval: false, ...approvalMeta };
      }
    }

    // 2. Check linkedStudentEmail on Parent User
    const targetEmail = String(dbUser?.linkedStudentEmail || reqUser.linkedStudentEmail || '').toLowerCase().trim();
    if (targetEmail) {
      if (!isApproved) {
        return { student: null, awaitingApproval: true, ...approvalMeta };
      }
      const linked = await Student.findOne({
        email: { $regex: new RegExp(`^${escapeRegex(targetEmail)}$`, 'i') },
      });
      if (linked) {
        return { student: linked, awaitingApproval: false, ...approvalMeta };
      }
    }

    // 3. Check Student explicitly linked via parentUserId or parentEmail by Admin
    const studentByParentRef = await Student.findOne({
      $or: [
        ...(reqUser._id ? [{ parentUserId: reqUser._id }] : []),
        ...(userEmail ? [{ parentEmail: { $regex: new RegExp(`^${escapeRegex(userEmail)}$`, 'i') } }] : []),
      ],
    });
    if (studentByParentRef) {
      if (isNativeParent && !isApproved) {
        return { student: null, awaitingApproval: true, ...approvalMeta };
      }
      return { student: studentByParentRef, awaitingApproval: false, ...approvalMeta };
    }

    // 4. Legacy: If User logged in via child's student email directly (dbUser.role === 'STUDENT')
    if (dbUser && dbUser.role === 'STUDENT' && userEmail) {
      const ownStudent = await Student.findOne({
        email: { $regex: new RegExp(`^${escapeRegex(userEmail)}$`, 'i') },
      });
      if (ownStudent) {
        return { student: ownStudent, awaitingApproval: false, ...approvalMeta };
      }
    }

    // Unlinked / unapproved parent -> return awaitingApproval: true and null student (NEVER another student!)
    return { student: null, awaitingApproval: true, ...approvalMeta };
  }

  return { student: null, awaitingApproval: false };
};

module.exports = { resolveStudentForUser, escapeRegex };
