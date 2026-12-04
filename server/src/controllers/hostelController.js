const mongoose = require('mongoose');
const HostelRoom = require('../models/HostelRoom');
const HostelAllocation = require('../models/HostelAllocation');
const HostelAttendance = require('../models/HostelAttendance');
const HostelOutpass = require('../models/HostelOutpass');
const HostelComplaint = require('../models/HostelComplaint');
const HostelVisitor = require('../models/HostelVisitor');
const HostelMess = require('../models/HostelMess');
const HostelAnnouncement = require('../models/HostelAnnouncement');
const HostelReport = require('../models/HostelReport');
const InstitutionSetting = require('../models/InstitutionSetting');
const Student = require('../models/Student');
const User = require('../models/User');
const { resolveStudentForUser } = require('../utils/resolveStudentForUser');
const { emitRealtimeEvent } = require('../utils/realtimeEvents');

const WARDEN_ROLES = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'WARDEN'];
const isWarden = (req) => WARDEN_ROLES.includes(req.user?.role);
const resolveResident = async (req) => {
  if (!['STUDENT', 'PARENT'].includes(req.user?.role)) return { student: null, awaitingApproval: false };
  const resolved = await resolveStudentForUser(req.user);
  if (resolved.student?.studentType !== 'Hostel') return { student: null, awaitingApproval: resolved.awaitingApproval };
  return resolved;
};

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

// -------------------------------------------------------------
// 1. DASHBOARD OVERVIEW
// -------------------------------------------------------------
exports.getDashboardStats = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const todayStr = new Date().toISOString().split('T')[0];

    const [residents, rooms, todayAtt, outpasses, complaints, visitors, announcements] = await Promise.all([
      HostelAllocation.find({ status: 'ACTIVE_RESIDENT' }),
      HostelRoom.find(),
      HostelAttendance.findOne({ date: todayStr }),
      HostelOutpass.find().sort({ createdAt: -1 }),
      HostelComplaint.find().sort({ createdAt: -1 }),
      HostelVisitor.find().sort({ createdAt: -1 }),
      HostelAnnouncement.find().sort({ isPinned: -1, createdAt: -1 }).limit(5),
    ]);

    const totalRooms = rooms.length;
    const totalBeds = rooms.reduce((sum, r) => sum + (r.capacity || 0), 0);
    const occupiedBeds = rooms.reduce((sum, r) => sum + (r.occupied || 0), 0);
    const vacantBeds = Math.max(0, totalBeds - occupiedBeds);
    const occupancyRate = totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0;

    const activeOutpasses = outpasses.filter((o) => o.status === 'APPROVED');
    const openComplaints = complaints.filter((c) => c.status === 'OPEN' || c.status === 'IN_PROGRESS');
    const inCampusVisitors = visitors.filter((v) => v.status === 'IN_CAMPUS');

    // Attendance stats
    let presentCount = 0;
    let absentCount = 0;
    let onLeaveCount = 0;
    if (todayAtt && todayAtt.records) {
      presentCount = todayAtt.records.filter((r) => r.status === 'PRESENT').length;
      absentCount = todayAtt.records.filter((r) => r.status === 'ABSENT').length;
      onLeaveCount = todayAtt.records.filter((r) => r.status === 'ON_LEAVE').length;
    }

    res.status(200).json({
      success: true,
      stats: {
        totalResidents: residents.length,
        totalRooms,
        totalBeds,
        occupiedBeds,
        vacantBeds,
        occupancyRate,
        presentCount,
        absentCount,
        onLeaveCount,
        activeOutpassesCount: activeOutpasses.length,
        openComplaintsCount: openComplaints.length,
        inCampusVisitorsCount: inCampusVisitors.length,
      },
      recentOutpasses: outpasses.slice(0, 5),
      recentComplaints: complaints.slice(0, 5),
      recentVisitors: visitors.slice(0, 5),
      recentAnnouncements: announcements,
    });
  } catch (error) {
    next(error);
  }
};

// -------------------------------------------------------------
// 2. HOSTEL STUDENTS (RESIDENTS DIRECTORY)
// -------------------------------------------------------------
exports.getResidents = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { search, block, status } = req.query;
    const query = {};

    if (!isWarden(req)) {
      const { student, awaitingApproval } = await resolveResident(req);
      if (!student || (req.user?.role === 'PARENT' && awaitingApproval)) {
        return res.status(200).json({ success: true, count: 0, data: [], residents: [] });
      }
      query.studentRoll = student.rollNo || student.studentId;
    }

    if (search) {
      query.$or = [
        { studentName: { $regex: search, $options: 'i' } },
        { studentRoll: { $regex: search, $options: 'i' } },
        { roomNo: { $regex: search, $options: 'i' } },
      ];
    }
    if (block && block !== 'ALL') {
      query.blockName = block;
    }
    if (status && status !== 'ALL') {
      query.status = status;
    }

    let residents = await HostelAllocation.find(query).sort({ createdAt: -1, studentName: 1 });

    // If zero allocations exist, check Student DB where studentType === 'Hostel' and auto-sync
    if (isWarden(req) && residents.length === 0 && !search && (!block || block === 'ALL')) {
      const hostelStudents = await Student.find({ studentType: 'Hostel' });
      if (hostelStudents.length > 0) {
        const toCreate = hostelStudents
          .filter((s) => s.hostelBlock && s.hostelRoom)
          .map((s) => ({
            studentId: s._id,
            studentName: s.name,
            studentRoll: s.rollNo || '',
            studentEmail: s.email,
            studentPhone: s.phone || '',
            gradeClass: s.gradeClass || '',
            section: s.section || '',
            blockName: s.hostelBlock,
            roomNo: s.hostelRoom,
            bedNo: '',
            checkInDate: new Date().toISOString().split('T')[0],
            guardianName: s.parentName && s.parentName !== 'Not specified' ? s.parentName : '',
            guardianPhone: s.phone || '',
            guardianRelation: 'Parent',
            status: 'ACTIVE_RESIDENT',
          }));
        if (toCreate.length > 0) {
          residents = await HostelAllocation.insertMany(toCreate);
        }
      }
    }

    res.status(200).json({
      success: true,
      count: residents.length,
      data: residents,
      residents,
    });
  } catch (error) {
    next(error);
  }
};

exports.allocateResident = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const {
      studentName,
      studentRoll,
      studentEmail,
      studentPhone,
      gradeClass,
      section,
      blockName,
      roomNo,
      bedNo,
      checkInDate,
      guardianName,
      guardianPhone,
      guardianRelation,
    } = req.body;

    if (!studentName || !studentRoll || !blockName || !roomNo) {
      return res.status(400).json({
        success: false,
        message: 'Student Name, Roll Number, Hostel Block, and Room Number are required.',
      });
    }

    // Check if student already has an active allocation
    const existing = await HostelAllocation.findOne({
      studentRoll: studentRoll.trim(),
      status: 'ACTIVE_RESIDENT',
    });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: `Student ${studentName} (Roll: ${studentRoll}) is already allocated to ${existing.blockName} - ${existing.roomNo}.`,
      });
    }

    // Enrich with Student record if enrolled in DB
    const matchedStudent = await Student.findOne({
      rollNo: { $regex: `^${String(studentRoll).trim().replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&')}$`, $options: 'i' },
    }).lean().catch(() => null);

    const resolvedName = (studentName || matchedStudent?.name || '').trim();
    const resolvedEmail = (studentEmail || matchedStudent?.email || '').trim();
    const resolvedPhone = (studentPhone || matchedStudent?.phone || '').trim();
    const resolvedGrade = (gradeClass || matchedStudent?.gradeClass || '').trim();
    const resolvedSection = (section || matchedStudent?.section || '').trim();
    const resolvedGuardian = (guardianName || (matchedStudent?.parentName && matchedStudent.parentName !== 'Not specified' ? matchedStudent.parentName : '')).trim();

    const allocation = await HostelAllocation.create({
      studentId: matchedStudent?._id || undefined,
      studentName: resolvedName,
      studentRoll: studentRoll.trim(),
      studentEmail: resolvedEmail,
      studentPhone: resolvedPhone,
      gradeClass: resolvedGrade,
      section: resolvedSection,
      blockName: blockName.trim(),
      roomNo: roomNo.trim(),
      bedNo: bedNo ? bedNo.trim() : 'Bed 1',
      checkInDate: checkInDate || new Date().toISOString().split('T')[0],
      guardianName: resolvedGuardian,
      guardianPhone: guardianPhone ? guardianPhone.trim() : resolvedPhone,
      guardianRelation: guardianRelation || 'Parent / Guardian',
      status: 'ACTIVE_RESIDENT',
    });

    // Update Room occupancy
    await HostelRoom.findOneAndUpdate(
      { blockName: blockName.trim(), roomNo: roomNo.trim() },
      { $inc: { occupied: 1 } }
    ).catch(() => {});

    // Update Student record if exists
    await Student.findOneAndUpdate(
      { rollNo: studentRoll.trim() },
      { studentType: 'Hostel', hostelBlock: blockName.trim(), hostelRoom: roomNo.trim() }
    ).catch(() => {});

    emitRealtimeEvent({
      event: 'hostel_updated',
      roles: ['ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'WARDEN'],
      emails: resolvedEmail ? [resolvedEmail, matchedStudent?.parentEmail] : [],
      data: { allocationId: allocation._id },
    });

    res.status(201).json({
      success: true,
      message: `Resident ${resolvedName} successfully registered into ${blockName} (${roomNo})!`,
      data: allocation,
      allocation,
    });
  } catch (error) {
    next(error);
  }
};

exports.reallocateResident = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { blockName, roomNo, bedNo } = req.body;
    const allocation = await HostelAllocation.findById(req.params.id);
    if (!allocation) {
      return res.status(404).json({ success: false, message: 'Resident allocation record not found.' });
    }

    const oldBlock = allocation.blockName;
    const oldRoom = allocation.roomNo;

    allocation.blockName = blockName || allocation.blockName;
    allocation.roomNo = roomNo || allocation.roomNo;
    allocation.bedNo = bedNo || allocation.bedNo;
    await allocation.save();

    // Adjust occupancy numbers
    if (oldBlock && oldRoom && (oldBlock !== blockName || oldRoom !== roomNo)) {
      await HostelRoom.findOneAndUpdate(
        { blockName: oldBlock, roomNo: oldRoom },
        { $inc: { occupied: -1 } }
      ).catch(() => {});
      await HostelRoom.findOneAndUpdate(
        { blockName: allocation.blockName, roomNo: allocation.roomNo },
        { $inc: { occupied: 1 } }
      ).catch(() => {});
    }

    // Update Student model
    await Student.findOneAndUpdate(
      { rollNo: allocation.studentRoll },
      { hostelBlock: allocation.blockName, hostelRoom: allocation.roomNo }
    ).catch(() => {});

    res.status(200).json({
      success: true,
      message: `Resident ${allocation.studentName} transferred to ${allocation.blockName} (${allocation.roomNo}).`,
      allocation,
    });
  } catch (error) {
    next(error);
  }
};

exports.vacateResident = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const allocation = await HostelAllocation.findById(req.params.id);
    if (!allocation) {
      return res.status(404).json({ success: false, message: 'Resident allocation record not found.' });
    }

    allocation.status = 'VACATED';
    await allocation.save();

    // Decrement room occupied count
    await HostelRoom.findOneAndUpdate(
      { blockName: allocation.blockName, roomNo: allocation.roomNo },
      { $inc: { occupied: -1 } }
    ).catch(() => {});

    res.status(200).json({
      success: true,
      message: `Resident ${allocation.studentName} marked as checked out. Bed freed.`,
      allocation,
    });
  } catch (error) {
    next(error);
  }
};

// -------------------------------------------------------------
// 3. HOSTEL & ROOM MANAGEMENT
// -------------------------------------------------------------
exports.getRooms = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { block, status, search } = req.query;
    const query = {};

    if (block && block !== 'ALL') {
      query.blockName = block;
    }
    if (status && status !== 'ALL') {
      query.status = status;
    }
    if (search) {
      query.$or = [
        { roomNo: { $regex: search, $options: 'i' } },
        { blockName: { $regex: search, $options: 'i' } },
        { floor: { $regex: search, $options: 'i' } },
      ];
    }

    const rooms = await HostelRoom.find(query).sort({ blockName: 1, roomNo: 1 });

    // Compute live occupants for each room
    const allAllocations = await HostelAllocation.find({ status: 'ACTIVE_RESIDENT' });
    const roomsWithOccupants = rooms.map((rm) => {
      const occupants = allAllocations
        .filter((a) => a.blockName === rm.blockName && a.roomNo === rm.roomNo)
        .map((a) => ({
          _id: a._id,
          studentName: a.studentName,
          studentRoll: a.studentRoll,
          bedNo: a.bedNo,
          checkInDate: a.checkInDate,
          guardianPhone: a.guardianPhone,
        }));

      const computedOccupied = occupants.length;
      const status = computedOccupied >= rm.capacity ? 'FULL' : rm.status === 'MAINTENANCE' ? 'MAINTENANCE' : 'AVAILABLE';

      return {
        ...rm.toObject(),
        occupied: computedOccupied,
        status,
        occupants,
      };
    });

    res.status(200).json({
      success: true,
      count: roomsWithOccupants.length,
      data: roomsWithOccupants,
      rooms: roomsWithOccupants,
    });
  } catch (error) {
    next(error);
  }
};

exports.createRoom = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { blockName, roomNo, floor, roomType, capacity, amenities, wardenName, wardenEmail, wardenPhone, curfewTime } = req.body;
    if (!blockName || !roomNo) {
      return res.status(400).json({ success: false, message: 'Block Name and Room Number are required.' });
    }

    const existing = await HostelRoom.findOne({ blockName: blockName.trim(), roomNo: roomNo.trim() });
    if (existing) {
      return res.status(400).json({ success: false, message: `${roomNo} already exists in ${blockName}.` });
    }

    let assignedWarden = null;
    if (wardenEmail) {
      assignedWarden = await User.findOne({
        email: String(wardenEmail).toLowerCase().trim(),
        role: 'WARDEN',
        isActive: true,
      }).select('name email');
      if (!assignedWarden) {
        return res.status(400).json({ success: false, message: 'Choose an active Warden account from this institution.' });
      }
    }

    const room = await HostelRoom.create({
      blockName: blockName.trim(),
      roomNo: roomNo.trim(),
      floor: floor || '1st Floor',
      roomType: roomType || 'Double',
      capacity: Number(capacity) || 2,
      occupied: 0,
      status: 'AVAILABLE',
      amenities: amenities || ['Wi-Fi', 'Attached Bath', 'Study Table'],
      wardenName: assignedWarden?.name || wardenName || '',
      wardenEmail: assignedWarden?.email || '',
      wardenPhone: wardenPhone || '',
      curfewTime: curfewTime || '09:30 PM',
    });

    res.status(201).json({
      success: true,
      message: `Room ${roomNo} added to ${blockName}!`,
      room,
    });
  } catch (error) {
    next(error);
  }
};

exports.updateRoom = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const updates = { ...req.body };
    if (updates.wardenEmail !== undefined) {
      const email = String(updates.wardenEmail || '').toLowerCase().trim();
      const warden = email ? await User.findOne({ email, role: 'WARDEN', isActive: true }).select('name email') : null;
      if (email && !warden) {
        return res.status(400).json({ success: false, message: 'Choose an active Warden account from this institution.' });
      }
      updates.wardenEmail = warden?.email || '';
      updates.wardenName = warden?.name || '';
    }
    const room = await HostelRoom.findByIdAndUpdate(req.params.id, updates, { new: true });
    if (!room) {
      return res.status(404).json({ success: false, message: 'Room not found.' });
    }

    res.status(200).json({
      success: true,
      message: `Room ${room.roomNo} updated successfully!`,
      room,
    });
  } catch (error) {
    next(error);
  }
};

exports.deleteRoom = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    await HostelRoom.findByIdAndDelete(req.params.id);
    res.status(200).json({ success: true, message: 'Room removed from inventory.' });
  } catch (error) {
    next(error);
  }
};

// -------------------------------------------------------------
// 4. HOSTEL ATTENDANCE (NIGHT ROLL CALL)
// -------------------------------------------------------------
exports.getAttendance = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { date = new Date().toISOString().split('T')[0], block } = req.query;

    if (!isWarden(req)) {
      const { student, awaitingApproval } = await resolveResident(req);
      if (!student || (req.user?.role === 'PARENT' && awaitingApproval)) {
        return res.status(200).json({ success: true, date, totalResidents: 0, records: [], isSaved: false });
      }
      const attendanceRecord = await HostelAttendance.findOne({ date });
      const records = (attendanceRecord?.records || []).filter((record) => String(record.studentRoll) === String(student.rollNo || student.studentId));
      return res.status(200).json({ success: true, date, totalResidents: records.length, records, isSaved: Boolean(attendanceRecord) });
    }

    const attendanceRecord = await HostelAttendance.findOne({ date });

    // Fetch active residents for template
    const residentQuery = { status: 'ACTIVE_RESIDENT' };
    if (block && block !== 'ALL') {
      residentQuery.blockName = block;
    }
    const residents = await HostelAllocation.find(residentQuery);

    let records = [];
    if (attendanceRecord && attendanceRecord.records && attendanceRecord.records.length > 0) {
      records = attendanceRecord.records;
      if (block && block !== 'ALL') {
        const blockRolls = new Set(residents.map((r) => r.studentRoll));
        records = records.filter((r) => blockRolls.has(r.studentRoll));
      }
    } else {
      // Create initial roster template populated with active residents
      records = residents.map((r) => ({
        studentName: r.studentName,
        studentRoll: r.studentRoll,
        roomNo: `${r.blockName} - ${r.roomNo}`,
        status: 'PRESENT',
        time: '09:30 PM',
        remarks: 'Biometric verified at gate',
      }));
    }

    res.status(200).json({
      success: true,
      date,
      totalResidents: residents.length,
      records,
      isSaved: Boolean(attendanceRecord),
    });
  } catch (error) {
    next(error);
  }
};

exports.saveAttendance = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { date, records, verifiedBy, blockName } = req.body;
    if (!date || !records || !Array.isArray(records)) {
      return res.status(400).json({ success: false, message: 'Date and attendance records array are required.' });
    }

    const updated = await HostelAttendance.findOneAndUpdate(
      { date },
      {
        date,
        blockName: blockName || 'All Campus Blocks',
        records,
        verifiedBy: verifiedBy || 'Hostel Warden',
      },
      { upsert: true, new: true }
    );

    res.status(200).json({
      success: true,
      message: `Night roll call for ${date} successfully recorded (${records.length} residents verified).`,
      attendance: updated,
    });
  } catch (error) {
    next(error);
  }
};

// -------------------------------------------------------------
// 5. LEAVE & OUTPASS
// -------------------------------------------------------------
exports.getOutpasses = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { status, search } = req.query;
    const query = {};

    if (!isWarden(req)) {
      const { student, awaitingApproval } = await resolveResident(req);
      if (!student || (req.user?.role === 'PARENT' && awaitingApproval)) {
        return res.status(200).json({ success: true, count: 0, data: [], outpasses: [] });
      }
      query.studentRoll = student.rollNo || student.studentId;
    }

    if (status && status !== 'ALL') {
      query.status = status;
    }
    if (search) {
      query.$or = [
        { studentName: { $regex: search, $options: 'i' } },
        { studentRoll: { $regex: search, $options: 'i' } },
        { passNumber: { $regex: search, $options: 'i' } },
      ];
    }

    const outpasses = await HostelOutpass.find(query).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: outpasses.length,
      data: outpasses,
      outpasses,
    });
  } catch (error) {
    next(error);
  }
};

exports.createOutpass = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    let {
      studentName,
      studentRoll,
      roomNo,
      blockName,
      outpassType,
      departureDate,
      departureTime,
      expectedReturnDate,
      expectedReturnTime,
      reason,
      guardianContact,
    } = req.body;

    let resident = null;
    if (isWarden(req)) {
      resident = studentRoll ? await Student.findOne({ rollNo: String(studentRoll).trim(), studentType: 'Hostel' }) : null;
      if (!resident) return res.status(404).json({ success: false, message: 'Select an enrolled hostel resident.' });
    } else {
      const resolved = await resolveResident(req);
      resident = resolved.student;
      if (!resident || (req.user?.role === 'PARENT' && resolved.awaitingApproval)) {
        return res.status(403).json({ success: false, message: 'Your account must be linked to an approved hostel resident.' });
      }
      studentName = resident.name;
      studentRoll = resident.rollNo || resident.studentId;
      roomNo = resident.hostelRoom || '';
      blockName = resident.hostelBlock || '';
      guardianContact = req.user?.role === 'PARENT' ? (req.user.phone || resident.parentPhone || '') : (resident.parentPhone || '');
    }

    if (!studentName || !departureDate || !expectedReturnDate || !reason) {
      return res.status(400).json({
        success: false,
        message: 'Student Name, Departure Date, Return Date, and Reason are required.',
      });
    }

    const passNumber = `GP-${Math.floor(1000 + Math.random() * 9000)}`;

    const isWardenOrAdmin = isWarden(req);

    const outpass = await HostelOutpass.create({
      passNumber,
      studentName: resident.name,
      studentRoll: resident.rollNo || resident.studentId,
      roomNo: resident.hostelRoom || roomNo || '',
      blockName: resident.hostelBlock || blockName || '',
      outpassType: outpassType || 'DAY_OUT',
      departureDate,
      departureTime: departureTime || '',
      expectedReturnDate,
      expectedReturnTime: expectedReturnTime || '',
      reason: reason.trim(),
      guardianContact: guardianContact || '',
      status: isWardenOrAdmin ? 'APPROVED' : 'PENDING',
      approvedBy: isWardenOrAdmin ? (req.user?.name || 'Hostel Warden') : '',
      remarks: isWardenOrAdmin ? 'Verified by Hostel Desk' : '',
    });

    res.status(201).json({
      success: true,
      message: `Outpass ${passNumber} issued successfully for ${studentName}!`,
      outpass,
    });
  } catch (error) {
    next(error);
  }
};

exports.updateOutpassStatus = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { status, remarks } = req.body;
    const outpass = await HostelOutpass.findById(req.params.id);
    if (!outpass) {
      return res.status(404).json({ success: false, message: 'Outpass not found.' });
    }

    const validTransitions = {
      PENDING: ['APPROVED', 'REJECTED'],
      APPROVED: ['RETURNED', 'OVERSTAYED'],
      OVERSTAYED: ['RETURNED'],
    };
    if (status && !validTransitions[outpass.status]?.includes(status)) {
      return res.status(409).json({ success: false, message: `Outpass cannot move from ${outpass.status} to ${status}.` });
    }

    outpass.status = status || outpass.status;
    if (remarks) outpass.remarks = remarks;

    if (status === 'RETURNED') {
      outpass.actualReturnDate = new Date().toISOString().split('T')[0];
      outpass.actualReturnTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }

    await outpass.save();

    res.status(200).json({
      success: true,
      message: `Outpass ${outpass.passNumber} status updated to ${outpass.status}.`,
      outpass,
    });
  } catch (error) {
    next(error);
  }
};

// -------------------------------------------------------------
// 6. COMPLAINTS & MAINTENANCE
// -------------------------------------------------------------
exports.getComplaints = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { status, category, search } = req.query;
    const query = {};

    if (!isWarden(req)) {
      const { student, awaitingApproval } = await resolveResident(req);
      if (!student || (req.user?.role === 'PARENT' && awaitingApproval)) {
        return res.status(200).json({ success: true, count: 0, data: [], complaints: [] });
      }
      query.residentRoll = student.rollNo || student.studentId;
    }

    if (status && status !== 'ALL') {
      query.status = status;
    }
    if (category && category !== 'ALL') {
      query.category = category;
    }
    if (search) {
      query.$or = [
        { ticketId: { $regex: search, $options: 'i' } },
        { residentName: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { roomNo: { $regex: search, $options: 'i' } },
      ];
    }

    const complaints = await HostelComplaint.find(query).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: complaints.length,
      data: complaints,
      complaints,
    });
  } catch (error) {
    next(error);
  }
};

exports.createComplaint = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    let { residentName, residentRoll, roomNo, blockName, category, priority, description, assignedStaff } = req.body;
    let resident = null;
    if (!isWarden(req)) {
      const resolved = await resolveResident(req);
      resident = resolved.student;
      if (!resident || (req.user?.role === 'PARENT' && resolved.awaitingApproval)) {
        return res.status(403).json({ success: false, message: 'Your account must be linked to an approved hostel resident.' });
      }
      residentName = resident.name;
      residentRoll = resident.rollNo || resident.studentId;
      roomNo = resident.hostelRoom || '';
      blockName = resident.hostelBlock || '';
    } else {
      resident = residentRoll ? await Student.findOne({ rollNo: String(residentRoll).trim(), studentType: 'Hostel' }) : null;
      if (!resident) return res.status(404).json({ success: false, message: 'Select an enrolled hostel resident.' });
      residentName = resident.name;
      residentRoll = resident.rollNo || resident.studentId;
      roomNo = resident.hostelRoom || roomNo;
      blockName = resident.hostelBlock || blockName;
    }
    if (!residentName || !roomNo || !description) {
      return res.status(400).json({
        success: false,
        message: 'Resident Name, Room Number, and Complaint Description are required.',
      });
    }
    if (category && !['Electrical', 'Plumbing', 'Carpentry', 'Wi-Fi', 'Cleanliness', 'Other'].includes(category)) {
      return res.status(400).json({ success: false, message: 'Select a supported hostel complaint category.' });
    }
    if (priority && !['LOW', 'MEDIUM', 'HIGH', 'URGENT'].includes(priority)) {
      return res.status(400).json({ success: false, message: 'Select a supported complaint priority.' });
    }

    const ticketId = `TKT-${(category || 'FAC').slice(0, 4).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;

    const complaint = await HostelComplaint.create({
      ticketId,
      residentName: resident.name,
      residentRoll: resident.rollNo || resident.studentId,
      roomNo: String(roomNo).trim(),
      blockName: blockName || '',
      category: category || 'Electrical',
      priority: priority || 'MEDIUM',
      description: description.trim(),
      status: 'OPEN',
      assignedStaff: isWarden(req) ? (assignedStaff || 'Campus Maintenance Team') : 'Campus Maintenance Team',
    });

    res.status(201).json({
      success: true,
      message: `Maintenance Ticket ${ticketId} registered successfully!`,
      complaint,
    });
  } catch (error) {
    next(error);
  }
};

exports.updateComplaintStatus = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { status, assignedStaff, resolutionNote } = req.body;
    const complaint = await HostelComplaint.findById(req.params.id);
    if (!complaint) {
      return res.status(404).json({ success: false, message: 'Ticket not found.' });
    }

    if (status) complaint.status = status;
    if (assignedStaff) complaint.assignedStaff = assignedStaff;
    if (resolutionNote) {
      complaint.resolutionNote = resolutionNote;
      complaint.resolvedDate = new Date().toISOString().split('T')[0];
    }

    await complaint.save();

    res.status(200).json({
      success: true,
      message: `Ticket ${complaint.ticketId} marked as ${complaint.status}.`,
      complaint,
    });
  } catch (error) {
    next(error);
  }
};

// -------------------------------------------------------------
// 7. VISITOR MANAGEMENT
// -------------------------------------------------------------
exports.getVisitors = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { status, search } = req.query;
    const query = {};

    if (!isWarden(req)) {
      const { student, awaitingApproval } = await resolveResident(req);
      if (!student || (req.user?.role === 'PARENT' && awaitingApproval)) {
        return res.status(200).json({ success: true, count: 0, data: [], visitors: [] });
      }
      query.residentRoll = student.rollNo || student.studentId;
    }

    if (status && status !== 'ALL') {
      query.status = status;
    }
    if (search) {
      query.$or = [
        { visitorName: { $regex: search, $options: 'i' } },
        { residentName: { $regex: search, $options: 'i' } },
        { visitorPass: { $regex: search, $options: 'i' } },
      ];
    }

    const visitors = await HostelVisitor.find(query).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: visitors.length,
      data: visitors,
      visitors,
    });
  } catch (error) {
    next(error);
  }
};

exports.createVisitor = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const {
      visitorName,
      visitorPhone,
      idProofType,
      relationship,
      residentName,
      residentRoll,
      roomNo,
      blockName,
      purpose,
      checkInTime,
    } = req.body;

    if (!visitorName || !visitorPhone || !residentName) {
      return res.status(400).json({
        success: false,
        message: 'Visitor Name, Phone, and Resident Visited are required.',
      });
    }

    const visitorPass = `VIS-${Math.floor(1000 + Math.random() * 9000)}`;

    const visitor = await HostelVisitor.create({
      visitorPass,
      visitorName: visitorName.trim(),
      visitorPhone: visitorPhone.trim(),
      idProofType: idProofType || 'Government ID',
      relationship: relationship || 'Parent / Guardian',
      residentName: residentName.trim(),
      residentRoll: residentRoll ? residentRoll.trim() : '',
      roomNo: roomNo || '',
      blockName: blockName || '',
      purpose: purpose || '',
      checkInDate: new Date().toISOString().split('T')[0],
      checkInTime: checkInTime || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      status: 'IN_CAMPUS',
    });

    res.status(201).json({
      success: true,
      message: `Visitor pass ${visitorPass} generated for ${visitorName}!`,
      visitor,
    });
  } catch (error) {
    next(error);
  }
};

exports.checkOutVisitor = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const visitor = await HostelVisitor.findById(req.params.id);
    if (!visitor) {
      return res.status(404).json({ success: false, message: 'Visitor record not found.' });
    }

    visitor.status = 'CHECKED_OUT';
    visitor.checkOutDate = new Date().toISOString().split('T')[0];
    visitor.checkOutTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    await visitor.save();

    res.status(200).json({
      success: true,
      message: `Visitor ${visitor.visitorName} checked out successfully.`,
      visitor,
    });
  } catch (error) {
    next(error);
  }
};

// -------------------------------------------------------------
// 8. MESS MANAGEMENT
// -------------------------------------------------------------
exports.getMessMenu = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const mess = await HostelMess.findOne().sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      data: mess,
      mess,
    });
  } catch (error) {
    next(error);
  }
};

exports.updateMessMenu = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { schedule, timings, specialNotices, weekLabel } = req.body;

    const updated = await HostelMess.findOneAndUpdate(
      {},
      {
        weekLabel: weekLabel || 'Updated Academic Term Schedule',
        schedule,
        timings,
        specialNotices,
      },
      { upsert: true, new: true }
    );

    res.status(200).json({
      success: true,
      message: 'Hostel mess timetable and timings updated successfully!',
      data: updated,
      mess: updated,
    });
  } catch (error) {
    next(error);
  }
};

// -------------------------------------------------------------
// 9. ANNOUNCEMENTS & NOTIFICATIONS
// -------------------------------------------------------------
exports.getAnnouncements = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;
    const query = {};
    if (req.query.category && req.query.category !== 'ALL') query.category = req.query.category;
    if (!isWarden(req)) {
      const { student, awaitingApproval } = await resolveResident(req);
      if (!student || awaitingApproval) return res.status(200).json({ success: true, count: 0, data: [], announcements: [] });
      const allocation = await HostelAllocation.findOne({
        status: 'ACTIVE_RESIDENT',
        $or: [{ studentId: student._id }, { studentRoll: student.studentId }],
      });
      if (!allocation) return res.status(200).json({ success: true, count: 0, data: [], announcements: [] });
      const blockName = allocation.blockName;
      query.targetAudience = { $in: ['ALL_RESIDENTS', 'All Hostel Blocks', blockName] };
    }
    const announcements = await HostelAnnouncement.find(query).sort({ isPinned: -1, createdAt: -1 });
    res.status(200).json({ success: true, count: announcements.length, data: announcements, announcements });
  } catch (error) { next(error); }
};

exports.createAnnouncement = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;
    const { title, category, targetAudience, priority, content, isPinned } = req.body;
    if (!title || !content) return res.status(400).json({ success: false, message: 'Announcement title and content are required.' });
    const audience = targetAudience || 'ALL_RESIDENTS';
    if (!['ALL_RESIDENTS', 'All Hostel Blocks'].includes(audience) && !(await HostelRoom.exists({ blockName: audience }))) {
      return res.status(400).json({ success: false, message: 'Choose a valid hostel block.' });
    }
    const announcement = await HostelAnnouncement.create({ title: title.trim(), category: category || 'General', targetAudience: audience === 'All Hostel Blocks' ? 'ALL_RESIDENTS' : audience, priority: priority || 'NORMAL', content: content.trim(), postedBy: req.user?.name || 'Hostel Warden', date: new Date().toISOString().split('T')[0], isPinned: Boolean(isPinned) });
    emitRealtimeEvent({ event: 'hostel_announcement_updated', data: { announcementId: announcement._id, targetAudience: announcement.targetAudience }, roles: ['STUDENT', 'PARENT'] });
    res.status(201).json({ success: true, message: 'Hostel announcement posted.', announcement });
  } catch (error) { next(error); }
};
exports.deleteAnnouncement = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    await HostelAnnouncement.findByIdAndDelete(req.params.id);
    res.status(200).json({ success: true, message: 'Announcement deleted.' });
  } catch (error) {
    next(error);
  }
};

// -------------------------------------------------------------
// 10. REPORTS & EXPORTS
// -------------------------------------------------------------
const computeHostelReportStats = async (blockFilter = 'ALL') => {
  const [residents, rooms, attendances, outpasses, complaints] = await Promise.all([
    HostelAllocation.find().sort({ studentName: 1 }),
    HostelRoom.find().sort({ blockName: 1, roomNo: 1 }),
    HostelAttendance.find().sort({ date: -1 }).limit(30),
    HostelOutpass.find().sort({ createdAt: -1 }),
    HostelComplaint.find().sort({ createdAt: -1 }),
  ]);

  if (blockFilter && blockFilter !== 'ALL') {
    rooms.splice(0, rooms.length, ...rooms.filter((room) => room.blockName === blockFilter));
    residents.splice(0, residents.length, ...residents.filter((resident) => resident.blockName === blockFilter));
    outpasses.splice(0, outpasses.length, ...outpasses.filter((pass) => pass.blockName === blockFilter));
    complaints.splice(0, complaints.length, ...complaints.filter((complaint) => complaint.blockName === blockFilter));
    attendances.splice(0, attendances.length, ...attendances.map((doc) => {
      const filteredRecords = (doc.records || []).filter((record) => record.blockName === blockFilter || (record.roomNo && rooms.some((room) => room.roomNo === record.roomNo && room.blockName === blockFilter)));
      return { ...doc.toObject(), records: filteredRecords };
    }).filter((doc) => doc.records.length));
  }

  const activeResidents = residents.filter((r) => r.status === 'ACTIVE_RESIDENT');
  const totalBeds = rooms.reduce((sum, r) => sum + (r.capacity || 0), 0);
  const occupiedBeds = rooms.reduce((sum, r) => sum + (r.occupied || 0), 0);
  const occupancyRate = totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0;

  let attTotal = 0;
  let attPresent = 0;
  attendances.forEach((doc) => {
    (doc.records || []).forEach((rec) => {
      attTotal += 1;
      if (rec.status === 'PRESENT') attPresent += 1;
    });
  });
  const curfewComplianceRate = attTotal > 0 ? Number(((attPresent / attTotal) * 100).toFixed(1)) : null;

  const resolvedComplaints = complaints.filter((c) => c.status === 'RESOLVED').length;
  const blockBreakdown = [...new Set(rooms.map((room) => room.blockName || 'Unassigned'))].map((blockName) => {
    const blockRooms = rooms.filter((room) => (room.blockName || 'Unassigned') === blockName);
    const beds = blockRooms.reduce((sum, room) => sum + (room.capacity || 0), 0);
    const occupied = blockRooms.reduce((sum, room) => sum + (room.occupied || 0), 0);
    return { blockName, rooms: blockRooms.length, beds, occupied, occupancyRate: beds ? Math.round(occupied / beds * 100) : 0, wardenName: blockRooms.find((room) => room.wardenName)?.wardenName || '' };
  });
  const attendanceTrend = attendances.slice().reverse().map((doc) => { const records = doc.records || []; const present = records.filter((record) => record.status === 'PRESENT').length; return { date: doc.date, present, total: records.length, rate: records.length ? Math.round(present / records.length * 100) : 0 }; });

  return {
    residents,
    rooms,
    attendances,
    outpasses,
    complaints,
    blockBreakdown,
    attendanceTrend,
    metrics: {
      totalResidents: activeResidents.length,
      totalRooms: rooms.length,
      totalBeds,
      occupiedBeds,
      occupancyRate,
      curfewComplianceRate,
      attendanceLogsCount: attTotal,
      resolvedComplaints,
      totalComplaints: complaints.length,
      totalOutpasses: outpasses.length,
    },
  };
};

exports.getReportsData = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const [computed, savedReports, setting, rooms] = await Promise.all([
      computeHostelReportStats(),
      HostelReport.find().sort({ createdAt: -1 }),
      InstitutionSetting.findOne(),
      HostelRoom.find().sort({ blockName: 1 }),
    ]);
    const assignedWardens = [...new Set(rooms.map((room) => room.wardenName).filter(Boolean))];
    const reportBranding = { name: setting?.institutionName || req.institution?.name || '', code: setting?.institutionCode || '', logo: setting?.logo || '', address: [setting?.address, setting?.city, setting?.state, setting?.pincode].filter(Boolean).join(', '), hostelName: setting?.hostelName || '', wardenName: req.user?.role === 'WARDEN' ? req.user.name : assignedWardens.join(', ') || req.user?.name || '' };

    res.status(200).json({
      success: true,
      ...computed,
      reportBranding,
      savedReports,
    });
  } catch (error) {
    next(error);
  }
};

exports.saveReportSnapshot = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { title, reportType, blockFilter, notes } = req.body;
    const scope = blockFilter || 'ALL';
    const computed = await computeHostelReportStats(scope);
    const setting = await InstitutionSetting.findOne();
    const reportRooms = computed.rooms || [];
    const assignedWardens = [...new Set(reportRooms.map((room) => room.wardenName).filter(Boolean))];
    const institutionSnapshot = { name: setting?.institutionName || req.institution?.name || '', code: setting?.institutionCode || '', logo: setting?.logo || '', address: [setting?.address, setting?.city, setting?.state, setting?.pincode].filter(Boolean).join(', '), hostelName: setting?.hostelName || '', wardenName: req.user?.role === 'WARDEN' ? req.user.name : assignedWardens.join(', ') || req.user?.name || '' };

    let seq = (await HostelReport.countDocuments()) + 1;
    let reportId = `HRP-${new Date().getFullYear()}-${String(seq).padStart(3, '0')}`;
    while (await HostelReport.exists({ reportId })) {
      seq += 1;
      reportId = `HRP-${new Date().getFullYear()}-${String(seq).padStart(3, '0')}`;
    }

    const report = await HostelReport.create({
      reportId,
      title: (title || `${reportType || 'FULL_AUDIT'} Hostel Report (${new Date().toISOString().split('T')[0]})`).trim(),
      reportType: reportType || 'FULL_AUDIT',
      blockFilter: scope,
      generatedBy: req.user?.name || 'Hostel Warden',
      generatedDate: new Date().toISOString().split('T')[0],
      summary: {
        totalResidents: computed.metrics.totalResidents,
        totalRooms: computed.metrics.totalRooms,
        totalBeds: computed.metrics.totalBeds,
        occupiedBeds: computed.metrics.occupiedBeds,
        occupancyRate: computed.metrics.occupancyRate,
        curfewComplianceRate: computed.metrics.curfewComplianceRate,
        resolvedComplaints: computed.metrics.resolvedComplaints,
        totalComplaints: computed.metrics.totalComplaints,
        totalOutpasses: computed.metrics.totalOutpasses,
      },
      notes: notes ? notes.trim() : '',
      institutionSnapshot,
      analyticsSnapshot: { blockBreakdown: computed.blockBreakdown || [], attendanceTrend: computed.attendanceTrend || [] },
    });

    res.status(201).json({
      success: true,
      message: `Hostel report snapshot ${reportId} saved to database!`,
      report,
    });
  } catch (error) {
    next(error);
  }
};

exports.deleteReportSnapshot = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const removed = await HostelReport.findByIdAndDelete(req.params.id);
    if (!removed) {
      return res.status(404).json({ success: false, message: 'Hostel report snapshot not found.' });
    }
    res.status(200).json({ success: true, message: 'Saved report removed from archive.' });
  } catch (error) {
    next(error);
  }
};

