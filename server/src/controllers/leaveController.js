const mongoose = require('mongoose');
const LeaveRequest = require('../models/LeaveRequest');

const checkDbConnection = (res) => {
  if (mongoose.connection.readyState !== 1) {
    res.status(503).json({
      success: false,
      message: 'Database is currently disconnected. Please check database connection.',
    });
    return false;
  }
  return true;
};

// Get leave requests
exports.getLeaves = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const userRole = req.user?.role;
    const userEmail = req.user?.email;
    const { email } = req.query;

    const filter = {};

    // Teachers and Students only see their own leaves unless Admin/Principal
    const isAdminOrPrincipal = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'].includes(userRole);

    if (!isAdminOrPrincipal) {
      filter.applicantEmail = (userEmail || email || '').toLowerCase().trim();
    } else if (email) {
      filter.applicantEmail = email.toLowerCase().trim();
    }

    const leaves = await LeaveRequest.find(filter).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: leaves.length,
      leaves,
    });
  } catch (error) {
    next(error);
  }
};

// Apply for leave (Teacher, Student, or Staff)
exports.applyForLeave = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const {
      leaveType,
      fromDate,
      toDate,
      reason,
      substitute = 'N/A',
      applicantName: reqName,
      applicantEmail: reqEmail,
    } = req.body;

    if (!leaveType || !fromDate || !toDate || !reason) {
      return res.status(400).json({
        success: false,
        message: 'Leave type, start date, end date, and reason are all required.',
      });
    }

    const applicantEmail = (req.user?.email || reqEmail || '').toLowerCase().trim();
    const applicantName = req.user?.name || reqName || 'Faculty Member';
    const role = req.user?.role || 'TEACHER';

    if (!applicantEmail) {
      return res.status(400).json({
        success: false,
        message: 'Applicant email is required to submit leave request.',
      });
    }

    // Calculate days
    const start = new Date(fromDate);
    const end = new Date(toDate);
    const diffTime = Math.abs(end - start);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
    const days = isNaN(diffDays) || diffDays < 1 ? 1 : diffDays;

    const count = await LeaveRequest.countDocuments();
    const leaveId = `LV-${301 + count}`;

    const leave = await LeaveRequest.create({
      leaveId,
      applicantName,
      applicantEmail,
      role,
      leaveType,
      fromDate,
      toDate,
      days,
      reason: reason.trim(),
      substitute: substitute.trim() || 'N/A',
      status: 'PENDING_APPROVAL',
    });

    res.status(201).json({
      success: true,
      message: 'Leave application submitted successfully for Principal / Admin review.',
      leave,
    });
  } catch (error) {
    next(error);
  }
};

// Update leave status (Approve, Reject, or Cancel)
exports.updateLeaveStatus = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { id } = req.params;
    const { status, remarks = '' } = req.body;

    if (!['APPROVED', 'REJECTED', 'CANCELLED', 'PENDING_APPROVAL'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be 'APPROVED', 'REJECTED', or 'CANCELLED'.",
      });
    }

    const query = mongoose.Types.ObjectId.isValid(id) ? { _id: id } : { leaveId: id };
    const existingLeave = await LeaveRequest.findOne(query);

    if (!existingLeave) {
      return res.status(404).json({
        success: false,
        message: 'Leave request not found.',
      });
    }

    const userRole = req.user?.role;
    const isPrincipalOrAdmin = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'].includes(userRole);

    // Only Principal or Admins can approve or reject
    if (['APPROVED', 'REJECTED'].includes(status) && !isPrincipalOrAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Only the Principal or Institution Admin has permission to approve or reject leave applications.',
      });
    }

    // Cancellation can be done by Principal/Admin or the applicant who submitted the request
    if (status === 'CANCELLED' && !isPrincipalOrAdmin && existingLeave.applicantEmail !== req.user?.email) {
      return res.status(403).json({
        success: false,
        message: 'You are only authorized to cancel your own leave requests.',
      });
    }

    let reviewerName = null;
    let decisionBy = null;
    let cancelledBy = null;

    if (status === 'CANCELLED') {
      if (!isPrincipalOrAdmin || existingLeave.applicantEmail === req.user?.email) {
        cancelledBy = `${req.user?.name || 'Applicant'} (Applicant)`;
        reviewerName = null;
        decisionBy = null;
      } else {
        cancelledBy = `${req.user?.name || 'Administrator'} (${req.user?.role === 'PRINCIPAL' ? 'Principal' : 'Admin'})`;
        reviewerName = cancelledBy;
        decisionBy = req.user?.role === 'PRINCIPAL' ? 'Principal' : 'Admin';
      }
    } else if (['APPROVED', 'REJECTED'].includes(status)) {
      reviewerName = `${req.user?.name || 'Administrator'} (${req.user?.role === 'PRINCIPAL' ? 'Principal' : 'Admin'})`;
      decisionBy = req.user?.role === 'PRINCIPAL' ? 'Principal' : 'Admin';
      cancelledBy = null;
    }

    existingLeave.status = status;
    existingLeave.reviewedBy = reviewerName;
    existingLeave.decisionBy = decisionBy;
    existingLeave.cancelledBy = cancelledBy;
    existingLeave.reviewedAt = new Date();
    if (remarks !== undefined) {
      existingLeave.remarks = remarks.trim();
    }
    await existingLeave.save();

    const decisionText = status === 'APPROVED' ? 'approved' : status === 'REJECTED' ? 'rejected' : status === 'CANCELLED' ? 'cancelled' : 'updated';
    const actedBy = cancelledBy || reviewerName || 'Principal Office';

    res.status(200).json({
      success: true,
      message: `Leave request ${existingLeave.leaveId} has been ${decisionText} by ${actedBy}.`,
      leave: existingLeave,
    });
  } catch (error) {
    next(error);
  }
};

// Delete / Cancel leave request
exports.deleteLeave = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { id } = req.params;
    const query = mongoose.Types.ObjectId.isValid(id) ? { _id: id } : { leaveId: id };

    const leave = await LeaveRequest.findOneAndDelete(query);
    if (!leave) {
      return res.status(404).json({
        success: false,
        message: 'Leave request not found.',
      });
    }

    res.status(200).json({
      success: true,
      message: `Leave application ${leave.leaveId} was cancelled successfully.`,
    });
  } catch (error) {
    next(error);
  }
};

