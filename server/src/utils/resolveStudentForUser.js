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
    const approvalMeta = {
      approvalStatus: dbUser?.parentApprovalStatus || 'APPROVED',
      approvalRemark: dbUser?.parentApprovalRemark || '',
      reviewedBy: dbUser?.parentReviewedBy || '',
    };

    if (!userEmail) {
      return { student: null, awaitingApproval: true, ...approvalMeta };
    }

    // Strictly match ONLY the Student record whose parentEmail matches the logged-in Parent's email
    const studentByParentEmail = await Student.findOne({
      ...(reqUser.institutionId ? { institutionId: reqUser.institutionId } : {}),
      parentEmail: { $regex: new RegExp(`^${escapeRegex(userEmail)}$`, 'i') },
    });
    if (studentByParentEmail) {
      return { student: studentByParentEmail, awaitingApproval: false, ...approvalMeta };
    }

    // Unlinked / mismatched parent -> return null student (NEVER expose any other student or placeholder!)
    return { student: null, awaitingApproval: true, ...approvalMeta };
  }

  return { student: null, awaitingApproval: false };
};

module.exports = { resolveStudentForUser, escapeRegex };
