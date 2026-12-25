const mongoose = require('mongoose');
const HostelRoom = require('../models/HostelRoom');
const HostelBlock = require('../models/HostelBlock');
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
const isAssignedWarden = (req) => req.user?.role === 'WARDEN';
const assignedRoomFilter = (req) => {
  if (!isAssignedWarden(req)) return null;
  const clauses = [{ wardenEmail: '' }, { wardenEmail: { $exists: false } }];
  if (req.user?.email) clauses.push({ wardenEmail: String(req.user.email).toLowerCase().trim() });
  if (req.user?.name) clauses.push({ wardenName: req.user.name });
  return { $or: clauses };
};
const getAssignedRooms = (req) => HostelRoom.find(assignedRoomFilter(req) || {}).lean();
const isRoomAssignedToWarden = (req, room) =>
  !isAssignedWarden(req) ||
  !room?.wardenEmail ||
  (req.user?.email && String(room.wardenEmail).toLowerCase() === String(req.user.email).toLowerCase()) ||
  (req.user?.name && String(room.wardenName || '') === String(req.user.name));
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

    const [allResidents, allRooms, attendanceDocs, allOutpasses, allComplaints, allVisitors, announcements, institutionSettings] = await Promise.all([
      HostelAllocation.find({ status: 'ACTIVE_RESIDENT' }),
      HostelRoom.find(),
      HostelAttendance.find({ date: todayStr }),
      HostelOutpass.find().sort({ createdAt: -1 }),
      HostelComplaint.find().sort({ createdAt: -1 }),
      HostelVisitor.find().sort({ createdAt: -1 }),
      HostelAnnouncement.find().sort({ isPinned: -1, createdAt: -1 }).limit(5),
      InstitutionSetting.findOne(),
    ]);

    const rooms = isAssignedWarden(req) ? allRooms.filter((room) => isRoomAssignedToWarden(req, room)) : allRooms;
    const roomKeys = new Set(rooms.map((room) => `${room.blockName}::${room.roomNo}`));
    const residents = allResidents.filter((resident) => roomKeys.has(`${resident.blockName}::${resident.roomNo}`));
    const outpasses = allOutpasses.filter((pass) => roomKeys.has(`${pass.blockName}::${pass.roomNo}`));
    const complaints = allComplaints.filter((complaint) => !isAssignedWarden(req) || roomKeys.has(`${complaint.blockName}::${complaint.roomNo}`));
    const visitorsEnabled = Boolean(institutionSettings?.enableHostelVisitors);
    const visitors = visitorsEnabled ? allVisitors.filter((visitor) => !isAssignedWarden(req) || roomKeys.has(`${visitor.blockName}::${visitor.roomNo}`)) : [];
    const todayAttendance = isAssignedWarden(req) ? attendanceDocs.filter((doc) => String(doc.wardenEmail || '').toLowerCase() === String(req.user.email || '').toLowerCase()) : attendanceDocs;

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
    const attendanceRecords = todayAttendance.flatMap((doc) => doc.records || []).filter((record) => !isAssignedWarden(req) || roomKeys.has(`${record.blockName}::${record.roomNo}`));
    presentCount = attendanceRecords.filter((record) => record.status === 'PRESENT').length;
    absentCount = attendanceRecords.filter((record) => record.status === 'ABSENT').length;
    onLeaveCount = attendanceRecords.filter((record) => record.status === 'ON_LEAVE').length;

    res.status(200).json({
      success: true,
      visitorManagementEnabled: visitorsEnabled,
      visitorRules: institutionSettings?.hostelVisitorRules || '',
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

    if (isAssignedWarden(req)) {
      const assignedRooms = await getAssignedRooms(req);
      if (!assignedRooms.length) {
        return res.status(200).json({ success: true, count: 0, data: [], residents: [], availableStudents: [] });
      }
      query.$and = [
        ...(query.$and || []),
        { $or: assignedRooms.map((room) => ({ blockName: room.blockName, roomNo: room.roomNo })) },
      ];
    }

    let residents = await HostelAllocation.find(query).sort({ createdAt: -1, studentName: 1 });

    // If zero allocations exist, check Student DB where studentType === 'Hostel' and auto-sync
    const existingRolls = new Set((await HostelAllocation.find({ status: 'ACTIVE_RESIDENT' }).distinct('studentRoll')).map(String));
    const availableStudents = isWarden(req)
      ? await Student.find({ studentType: 'Hostel', status: { $ne: 'Inactive' } }).sort({ name: 1 }).lean()
      : [];
    const unallocatedStudents = availableStudents.filter((student) => !existingRolls.has(String(student.rollNo || student.studentId)));

    res.status(200).json({
      success: true,
      count: residents.length,
      data: residents,
      residents,
      availableStudents: unallocatedStudents,
    });
  } catch (error) {
    next(error);
  }
};

exports.getAvailableHostelStudents = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;
    const [students, allocations] = await Promise.all([
      Student.find({ studentType: 'Hostel', status: { $ne: 'Inactive' } }).sort({ name: 1 }).lean(),
      HostelAllocation.find({ status: 'ACTIVE_RESIDENT' }).select('studentId studentRoll').lean(),
    ]);
    const allocatedIds = new Set(allocations.map((item) => String(item.studentId || '')));
    const allocatedRolls = new Set(allocations.map((item) => String(item.studentRoll || '')));
    const availableStudents = students.filter((student) => !allocatedIds.has(String(student._id)) && !allocatedRolls.has(String(student.rollNo || student.studentId)));
    res.status(200).json({ success: true, count: availableStudents.length, students: availableStudents, data: availableStudents });
  } catch (error) { next(error); }
};

exports.allocateResident = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;
    const { studentId, blockName, roomNo } = req.body;
    if (!studentId || !blockName || !roomNo) return res.status(400).json({ success: false, message: 'Select an enrolled hostel student and an assigned room.' });
    const matchedStudent = await Student.findById(studentId).lean();
    if (!matchedStudent || matchedStudent.studentType !== 'Hostel' || matchedStudent.status === 'Inactive') {
      return res.status(404).json({ success: false, message: 'The selected student is not an active hostel student in this institution.' });
    }
    const studentRoll = String(matchedStudent.rollNo || matchedStudent.studentId || '').trim();
    if (!studentRoll) return res.status(400).json({ success: false, message: 'The institution student record has no roll number or student ID.' });
    const existing = await HostelAllocation.findOne({ $or: [{ studentId: matchedStudent._id }, { studentRoll }], status: 'ACTIVE_RESIDENT' });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: `This student is already allocated to ${existing.blockName} - ${existing.roomNo}.`,
      });
    }
    const room = await HostelRoom.findOne({ blockName: String(blockName).trim(), roomNo: String(roomNo).trim() });
    if (!room || room.status === 'MAINTENANCE') return res.status(404).json({ success: false, message: 'The selected room is unavailable.' });
    if (!isRoomAssignedToWarden(req, room)) return res.status(403).json({ success: false, message: 'You can allocate students only to rooms assigned to you.' });
    const roomResidents = await HostelAllocation.find({ blockName: room.blockName, roomNo: room.roomNo, status: 'ACTIVE_RESIDENT' }).select('bedNo').lean();
    const hasFixedCap = Number(room.capacity || 0) > 0;
    if (hasFixedCap && roomResidents.length >= Number(room.capacity)) return res.status(409).json({ success: false, message: 'This room has no available beds.' });
    const usedBeds = new Set(roomResidents.map((resident) => String(resident.bedNo || '').toLowerCase()));
    const requestedBed = String(req.body.bedNo || '').trim();
    const bedLimit = hasFixedCap ? Number(room.capacity) : roomResidents.length + 1;
    const bedNo = requestedBed || Array.from({ length: bedLimit }, (_, index) => `Bed ${index + 1}`).find((bed) => !usedBeds.has(bed.toLowerCase())) || `Bed ${roomResidents.length + 1}`;
    if (requestedBed && usedBeds.has(bedNo.toLowerCase())) return res.status(409).json({ success: false, message: 'That bed is no longer available in this room.' });
    const resolvedName = String(matchedStudent.name || '').trim();
    const resolvedEmail = String(matchedStudent.email || '').trim();
    const resolvedPhone = String(matchedStudent.phone || '').trim();
    const resolvedGuardian = matchedStudent.parentName && matchedStudent.parentName !== 'Not specified' ? matchedStudent.parentName : '';
    const allocation = await HostelAllocation.create({
      studentId: matchedStudent._id,
      studentName: resolvedName,
      studentRoll,
      studentEmail: resolvedEmail,
      studentPhone: resolvedPhone,
      gradeClass: matchedStudent.gradeClass || '',
      section: matchedStudent.section || '',
      blockName: room.blockName,
      roomNo: room.roomNo,
      bedNo,
      checkInDate: new Date().toISOString().split('T')[0],
      guardianName: resolvedGuardian,
      guardianPhone: matchedStudent.parentPhone || '',
      guardianRelation: 'Parent / Guardian',
      status: 'ACTIVE_RESIDENT',
    });

    // Update Room occupancy
    await HostelRoom.findOneAndUpdate(
      { blockName: room.blockName, roomNo: room.roomNo },
      { $inc: { occupied: 1 } }
    ).catch(() => {});

    // Update Student record if exists
    await Student.findByIdAndUpdate(matchedStudent._id, { studentType: 'Hostel', hostelBlock: room.blockName, hostelRoom: room.roomNo, hostelBedNo: bedNo });

    emitRealtimeEvent({
      event: 'hostel_updated',
      roles: ['ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'WARDEN'],
      emails: resolvedEmail ? [resolvedEmail, matchedStudent?.parentEmail] : [],
      data: { allocationId: allocation._id },
    });

    res.status(201).json({
      success: true,
      message: `Resident ${resolvedName} successfully allocated to ${room.blockName}, room ${room.roomNo}, ${bedNo}.`,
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

    const currentRoom = await HostelRoom.findOne({ blockName: allocation.blockName, roomNo: allocation.roomNo });
    if (isAssignedWarden(req) && !isRoomAssignedToWarden(req, currentRoom)) return res.status(403).json({ success: false, message: 'This resident is not assigned to your rooms.' });
    const targetRoom = await HostelRoom.findOne({ blockName: String(blockName || allocation.blockName).trim(), roomNo: String(roomNo || allocation.roomNo).trim() });
    if (!targetRoom || targetRoom.status === 'MAINTENANCE') return res.status(404).json({ success: false, message: 'The destination room is unavailable.' });
    if (!isRoomAssignedToWarden(req, targetRoom)) return res.status(403).json({ success: false, message: 'You can transfer residents only to rooms assigned to you.' });

    const oldBlock = allocation.blockName;
    const oldRoom = allocation.roomNo;

    const targetOccupants = await HostelAllocation.find({ blockName: targetRoom.blockName, roomNo: targetRoom.roomNo, status: 'ACTIVE_RESIDENT', _id: { $ne: allocation._id } }).select('bedNo').lean();
    const targetHasFixedCap = Number(targetRoom.capacity || 0) > 0;
    if (targetHasFixedCap && targetOccupants.length >= Number(targetRoom.capacity)) return res.status(409).json({ success: false, message: 'The destination room has no free beds.' });
    const usedBeds = new Set(targetOccupants.map((occupant) => String(occupant.bedNo || '').toLowerCase()));
    const bedLimit = targetHasFixedCap ? Number(targetRoom.capacity) : targetOccupants.length + 1;
    const nextBed = String(bedNo || '').trim() || Array.from({ length: bedLimit }, (_, index) => `Bed ${index + 1}`).find((bed) => !usedBeds.has(bed.toLowerCase())) || `Bed ${targetOccupants.length + 1}`;
    if (bedNo && usedBeds.has(nextBed.toLowerCase())) return res.status(409).json({ success: false, message: 'That bed is already occupied.' });
    allocation.blockName = targetRoom.blockName;
    allocation.roomNo = targetRoom.roomNo;
    allocation.bedNo = nextBed;
    await allocation.save();

    // Adjust occupancy numbers
    if (oldBlock && oldRoom && (oldBlock !== allocation.blockName || oldRoom !== allocation.roomNo)) {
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
    if (allocation.studentId) await Student.findByIdAndUpdate(allocation.studentId, { hostelBlock: allocation.blockName, hostelRoom: allocation.roomNo, hostelBedNo: allocation.bedNo }).catch(() => {});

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

    const currentRoom = await HostelRoom.findOne({ blockName: allocation.blockName, roomNo: allocation.roomNo });
    if (isAssignedWarden(req) && !isRoomAssignedToWarden(req, currentRoom)) return res.status(403).json({ success: false, message: 'This resident is not assigned to your rooms.' });

    allocation.status = 'VACATED';
    await allocation.save();

    // Decrement room occupied count
    await HostelRoom.findOneAndUpdate(
      { blockName: allocation.blockName, roomNo: allocation.roomNo },
      { $inc: { occupied: -1 } }
    ).catch(() => {});

    if (allocation.studentId) await Student.findByIdAndUpdate(allocation.studentId, { hostelBlock: '', hostelRoom: '', hostelBedNo: '' }).catch(() => {});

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
// 3. HOSTEL BLOCKS & ROOM MANAGEMENT
// -------------------------------------------------------------
exports.getBlocks = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const [blockDocs, rooms, activeAllocations] = await Promise.all([
      HostelBlock.find(assignedRoomFilter(req) || {}).sort({ name: 1 }).lean(),
      HostelRoom.find(assignedRoomFilter(req) || {}).sort({ blockName: 1, roomNo: 1 }).lean(),
      HostelAllocation.find({ status: 'ACTIVE_RESIDENT' }).select('blockName roomNo').lean(),
    ]);

    const blockMap = new Map();
    for (const blk of blockDocs) {
      const key = String(blk.name || '').trim().toLowerCase();
      if (!key) continue;
      blockMap.set(key, {
        _id: blk._id,
        name: blk.name,
        description: blk.description || '',
        wardenName: blk.wardenName || '',
        wardenEmail: blk.wardenEmail || '',
        roomCount: 0,
        studentCount: 0,
      });
    }

    for (const rm of rooms) {
      const cleanName = String(rm.blockName || '').trim();
      if (!cleanName) continue;
      const key = cleanName.toLowerCase();
      if (!blockMap.has(key)) {
        blockMap.set(key, {
          _id: null,
          name: cleanName,
          description: '',
          wardenName: rm.wardenName || '',
          wardenEmail: rm.wardenEmail || '',
          roomCount: 0,
          studentCount: 0,
        });
      }
      blockMap.get(key).roomCount += 1;
    }

    for (const alloc of activeAllocations) {
      const key = String(alloc.blockName || '').trim().toLowerCase();
      if (blockMap.has(key)) {
        blockMap.get(key).studentCount += 1;
      }
    }

    const blocks = Array.from(blockMap.values()).sort((a, b) =>
      String(a.name).localeCompare(String(b.name), undefined, { numeric: true })
    );

    res.status(200).json({ success: true, count: blocks.length, blocks, data: blocks });
  } catch (error) {
    next(error);
  }
};

exports.createBlock = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const cleanName = String(req.body?.name || '').trim();
    const description = String(req.body?.description || '').trim();
    if (!cleanName) {
      return res.status(400).json({ success: false, message: 'Block name is required (e.g. Block A).' });
    }

    const existing = await HostelBlock.findOne({
      name: { $regex: new RegExp(`^${cleanName.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&')}$`, 'i') },
    });
    if (existing) {
      return res.status(400).json({ success: false, message: `Block "${cleanName}" already exists.` });
    }

    const isSelfWarden = req.user?.role === 'WARDEN';
    const block = await HostelBlock.create({
      name: cleanName,
      description,
      wardenName: req.body?.wardenName || (isSelfWarden ? req.user?.name || '' : ''),
      wardenEmail: req.body?.wardenEmail || (isSelfWarden ? String(req.user?.email || '').toLowerCase().trim() : ''),
    });

    emitRealtimeEvent({
      event: 'hostel_updated',
      roles: ['ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'WARDEN'],
      data: { action: 'BLOCK_CREATED', blockName: block.name },
    });

    res.status(201).json({ success: true, message: `Hostel block "${block.name}" added!`, block });
  } catch (error) {
    next(error);
  }
};

exports.updateBlock = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;
    const block = await HostelBlock.findById(req.params.id);
    if (!block) return res.status(404).json({ success: false, message: 'Block not found.' });

    const oldName = block.name;
    const nextName = String(req.body?.name || oldName).trim();
    if (!nextName) return res.status(400).json({ success: false, message: 'Block name cannot be empty.' });

    block.name = nextName;
    if (req.body?.description !== undefined) block.description = String(req.body.description).trim();
    await block.save();

    if (oldName !== nextName) {
      await Promise.all([
        HostelRoom.updateMany({ blockName: oldName }, { $set: { blockName: nextName } }),
        HostelAllocation.updateMany({ blockName: oldName }, { $set: { blockName: nextName } }),
        Student.updateMany({ hostelBlock: oldName }, { $set: { hostelBlock: nextName } }),
      ]).catch(() => {});
    }

    emitRealtimeEvent({
      event: 'hostel_updated',
      roles: ['ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'WARDEN'],
      data: { action: 'BLOCK_UPDATED', blockName: nextName },
    });

    res.status(200).json({ success: true, message: `Block updated to "${nextName}".`, block });
  } catch (error) {
    next(error);
  }
};

exports.deleteBlock = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;
    const block = await HostelBlock.findById(req.params.id);
    if (!block) return res.status(404).json({ success: false, message: 'Block not found.' });

    const roomCount = await HostelRoom.countDocuments({ blockName: block.name });
    if (roomCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Remove the ${roomCount} room(s) inside "${block.name}" before deleting the block.`,
      });
    }

    await HostelBlock.findByIdAndDelete(block._id);
    emitRealtimeEvent({
      event: 'hostel_updated',
      roles: ['ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'WARDEN'],
      data: { action: 'BLOCK_DELETED', blockName: block.name },
    });

    res.status(200).json({ success: true, message: `Block "${block.name}" removed.` });
  } catch (error) {
    next(error);
  }
};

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

    if (isAssignedWarden(req)) {
      const assignedRooms = await getAssignedRooms(req);
      if (!assignedRooms.length) return res.status(200).json({ success: true, count: 0, data: [], rooms: [] });
      query.$and = [...(query.$and || []), { $or: assignedRooms.map((room) => ({ blockName: room.blockName, roomNo: room.roomNo })) }];
    }

    const rooms = await HostelRoom.find(query).sort({ blockName: 1, roomNo: 1 });

    // Compute live occupants for each room with complete details for Warden table
    const allAllocations = await HostelAllocation.find({ status: 'ACTIVE_RESIDENT' }).sort({ createdAt: 1 });
    const roomsWithOccupants = rooms.map((rm) => {
      const occupants = allAllocations
        .filter((a) => a.blockName === rm.blockName && a.roomNo === rm.roomNo)
        .map((a) => ({
          _id: a._id,
          studentId: a.studentId || null,
          studentName: a.studentName,
          gradeClass: a.gradeClass || '',
          section: a.section || '',
          studentRoll: a.studentRoll,
          guardianName: a.guardianName || '',
          guardianPhone: a.guardianPhone || '',
          bedNo: a.bedNo || '',
          checkInDate: a.checkInDate || '',
          customFields: a.customFields || {},
        }));

      const computedOccupied = occupants.length;
      const hasFixedCapacity = Number(rm.capacity || 0) > 0;
      const computedStatus =
        rm.status === 'MAINTENANCE'
          ? 'MAINTENANCE'
          : hasFixedCapacity && computedOccupied >= Number(rm.capacity)
          ? 'FULL'
          : 'AVAILABLE';

      return {
        ...rm.toObject(),
        occupied: computedOccupied,
        status: computedStatus,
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

    const cleanBlock = blockName.trim();
    const cleanRoom = roomNo.trim();
    const existing = await HostelRoom.findOne({ blockName: cleanBlock, roomNo: cleanRoom });
    if (existing) {
      return res.status(400).json({ success: false, message: `${cleanRoom} already exists in ${cleanBlock}.` });
    }

    let assignedWarden = null;
    const isSelfWarden = req.user?.role === 'WARDEN';
    const effectiveWardenEmail = wardenEmail ? String(wardenEmail).toLowerCase().trim() : isSelfWarden ? String(req.user?.email || '').toLowerCase().trim() : '';
    if (wardenEmail) {
      assignedWarden = await User.findOne({
        email: effectiveWardenEmail,
        role: 'WARDEN',
        isActive: true,
      }).select('name email');
      if (!assignedWarden) {
        return res.status(400).json({ success: false, message: 'Choose an active Warden account from this institution.' });
      }
    }

    // Ensure matching HostelBlock exists
    const existingBlock = await HostelBlock.findOne({
      name: { $regex: new RegExp(`^${cleanBlock.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&')}$`, 'i') },
    });
    if (!existingBlock) {
      await HostelBlock.create({
        name: cleanBlock,
        wardenName: assignedWarden?.name || wardenName || (isSelfWarden ? req.user?.name || '' : ''),
        wardenEmail: assignedWarden?.email || effectiveWardenEmail,
      }).catch(() => {});
    }

    const parsedCap = Number(capacity);
    const room = await HostelRoom.create({
      blockName: cleanBlock,
      roomNo: cleanRoom,
      floor: floor || 'Ground / 1st Floor',
      roomType: roomType || (parsedCap > 0 ? 'Double' : 'Flexible'),
      capacity: Number.isFinite(parsedCap) && parsedCap >= 0 ? parsedCap : 0,
      occupied: 0,
      status: 'AVAILABLE',
      amenities: amenities || ['Wi-Fi', 'Study Table'],
      wardenName: assignedWarden?.name || wardenName || (isSelfWarden ? req.user?.name || '' : ''),
      wardenEmail: assignedWarden?.email || effectiveWardenEmail,
      wardenPhone: wardenPhone || '',
      curfewTime: curfewTime || '09:30 PM',
    });

    emitRealtimeEvent({
      event: 'hostel_updated',
      roles: ['ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'WARDEN'],
      data: { action: 'ROOM_CREATED', blockName: room.blockName, roomNo: room.roomNo },
    });

    res.status(201).json({
      success: true,
      message: `Room ${cleanRoom} added to ${cleanBlock}!`,
      room,
    });
  } catch (error) {
    next(error);
  }
};

exports.addStudentToRoom = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const room = await HostelRoom.findById(req.params.roomId);
    if (!room) {
      return res.status(404).json({ success: false, message: 'Hostel room not found.' });
    }
    if (!isRoomAssignedToWarden(req, room)) {
      return res.status(403).json({ success: false, message: 'You can manage students only in your assigned rooms.' });
    }

    const rawRoll = String(req.body?.studentRoll || '').trim();
    const rawName = String(req.body?.studentName || '').trim();

    let matchedStudent = null;
    if (req.body?.studentId && mongoose.Types.ObjectId.isValid(String(req.body.studentId))) {
      matchedStudent = await Student.findById(req.body.studentId).lean();
    } else if (rawRoll) {
      const rollRegex = new RegExp(`^${rawRoll.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&')}$`, 'i');
      matchedStudent = await Student.findOne({ $or: [{ rollNo: rollRegex }, { studentId: rollRegex }] }).lean();
    }

    const studentName = rawName || String(matchedStudent?.name || '').trim();
    const studentRoll = rawRoll || String(matchedStudent?.rollNo || matchedStudent?.studentId || '').trim();
    const gradeClass = String(req.body?.gradeClass || matchedStudent?.gradeClass || '').trim();
    const guardianName = String(
      req.body?.guardianName ||
      (matchedStudent?.parentName && matchedStudent.parentName !== 'Not specified' ? matchedStudent.parentName : '') ||
      ''
    ).trim();
    const guardianPhone = String(req.body?.guardianPhone || matchedStudent?.parentPhone || matchedStudent?.phone || '').trim();
    const customFields = req.body?.customFields && typeof req.body.customFields === 'object' ? req.body.customFields : {};

    if (!studentName || !studentRoll) {
      return res.status(400).json({ success: false, message: 'Student Name and Roll Number are required.' });
    }

    const currentOccupantsCount = await HostelAllocation.countDocuments({
      blockName: room.blockName,
      roomNo: room.roomNo,
      status: 'ACTIVE_RESIDENT',
    });

    const allocation = await HostelAllocation.create({
      studentId: matchedStudent?._id || undefined,
      studentName,
      studentRoll,
      studentEmail: matchedStudent?.email || '',
      studentPhone: matchedStudent?.phone || guardianPhone,
      gradeClass,
      section: matchedStudent?.section || '',
      blockName: room.blockName,
      roomNo: room.roomNo,
      bedNo: `Bed ${currentOccupantsCount + 1}`,
      checkInDate: new Date().toISOString().split('T')[0],
      guardianName,
      guardianPhone,
      guardianRelation: 'Parent / Guardian',
      customFields,
      status: 'ACTIVE_RESIDENT',
    });

    await HostelRoom.findByIdAndUpdate(room._id, { occupied: currentOccupantsCount + 1 }).catch(() => {});

    if (matchedStudent?._id) {
      await Student.findByIdAndUpdate(matchedStudent._id, {
        studentType: 'Hostel',
        hostelBlock: room.blockName,
        hostelRoom: room.roomNo,
        hostelBedNo: allocation.bedNo,
      }).catch(() => {});
    }

    emitRealtimeEvent({
      event: 'hostel_updated',
      roles: ['ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'WARDEN'],
      emails: matchedStudent?.email ? [matchedStudent.email, matchedStudent.parentEmail].filter(Boolean) : [],
      data: { action: 'ROOM_STUDENT_ADDED', roomId: room._id, allocationId: allocation._id },
    });

    res.status(201).json({
      success: true,
      message: `Added ${studentName} to ${room.blockName} - ${room.roomNo}.`,
      allocation,
    });
  } catch (error) {
    next(error);
  }
};

exports.updateResidentDetails = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const allocation = await HostelAllocation.findById(req.params.id);
    if (!allocation) {
      return res.status(404).json({ success: false, message: 'Student room record not found.' });
    }

    const room = await HostelRoom.findOne({ blockName: allocation.blockName, roomNo: allocation.roomNo });
    if (room && isAssignedWarden(req) && !isRoomAssignedToWarden(req, room)) {
      return res.status(403).json({ success: false, message: 'You can edit students only in your assigned rooms.' });
    }

    const { studentName, gradeClass, studentRoll, guardianName, guardianPhone, customFields } = req.body;
    if (studentName !== undefined) allocation.studentName = String(studentName).trim();
    if (gradeClass !== undefined) allocation.gradeClass = String(gradeClass).trim();
    if (studentRoll !== undefined) allocation.studentRoll = String(studentRoll).trim();
    if (guardianName !== undefined) allocation.guardianName = String(guardianName).trim();
    if (guardianPhone !== undefined) allocation.guardianPhone = String(guardianPhone).trim();
    if (customFields && typeof customFields === 'object') {
      allocation.customFields = { ...(allocation.customFields || {}), ...customFields };
    }

    await allocation.save();

    emitRealtimeEvent({
      event: 'hostel_updated',
      roles: ['ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'WARDEN'],
      data: { action: 'ROOM_STUDENT_UPDATED', allocationId: allocation._id },
    });

    res.status(200).json({
      success: true,
      message: `Updated details for ${allocation.studentName}.`,
      allocation,
    });
  } catch (error) {
    next(error);
  }
};

exports.removeResidentRow = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const allocation = await HostelAllocation.findById(req.params.id);
    if (!allocation) {
      return res.status(404).json({ success: false, message: 'Student room record not found.' });
    }

    const room = await HostelRoom.findOne({ blockName: allocation.blockName, roomNo: allocation.roomNo });
    if (room && isAssignedWarden(req) && !isRoomAssignedToWarden(req, room)) {
      return res.status(403).json({ success: false, message: 'You can remove students only from your assigned rooms.' });
    }

    await HostelAllocation.findByIdAndDelete(allocation._id);

    if (room) {
      const remainingCount = await HostelAllocation.countDocuments({
        blockName: room.blockName,
        roomNo: room.roomNo,
        status: 'ACTIVE_RESIDENT',
      });
      await HostelRoom.findByIdAndUpdate(room._id, { occupied: remainingCount }).catch(() => {});
    }

    if (allocation.studentId) {
      await Student.findByIdAndUpdate(allocation.studentId, {
        hostelBlock: '',
        hostelRoom: '',
        hostelBedNo: '',
      }).catch(() => {});
    }

    emitRealtimeEvent({
      event: 'hostel_updated',
      roles: ['ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'WARDEN'],
      data: { action: 'ROOM_STUDENT_REMOVED', allocationId: allocation._id },
    });

    res.status(200).json({ success: true, message: `${allocation.studentName} removed from room.` });
  } catch (error) {
    next(error);
  }
};

exports.updateRoomColumns = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const room = await HostelRoom.findById(req.params.roomId);
    if (!room) {
      return res.status(404).json({ success: false, message: 'Hostel room not found.' });
    }
    if (!isRoomAssignedToWarden(req, room)) {
      return res.status(403).json({ success: false, message: 'You can customize columns only for your assigned rooms.' });
    }

    if (req.body?.tableHeaders && typeof req.body.tableHeaders === 'object') {
      room.tableHeaders = { ...(room.tableHeaders || {}), ...req.body.tableHeaders };
      room.markModified('tableHeaders');
    }
    if (Array.isArray(req.body?.extraColumns)) {
      room.extraColumns = req.body.extraColumns.map((c) => String(c || '').trim()).filter(Boolean);
    }

    await room.save();

    emitRealtimeEvent({
      event: 'hostel_updated',
      roles: ['ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'WARDEN'],
      data: { action: 'ROOM_COLUMNS_UPDATED', roomId: room._id },
    });

    res.status(200).json({ success: true, message: 'Table columns updated!', room });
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
    const { date = new Date().toISOString().split('T')[0], block, roomNo } = req.query;
    if (!isWarden(req)) {
      const { student, awaitingApproval } = await resolveResident(req);
      if (!student || (req.user?.role === 'PARENT' && awaitingApproval)) return res.status(200).json({ success: true, date, totalResidents: 0, records: [], isSaved: false });
      const allocation = await HostelAllocation.findOne({ status: 'ACTIVE_RESIDENT', $or: [{ studentId: student._id }, { studentRoll: student.rollNo || student.studentId }] });
      if (!allocation) return res.status(200).json({ success: true, date, totalResidents: 0, records: [], isSaved: false });
      const docs = await HostelAttendance.find({ date });
      const records = docs.flatMap((doc) => doc.records || []).filter((record) => String(record.studentRoll) === String(allocation.studentRoll));
      return res.status(200).json({ success: true, date, totalResidents: records.length, records, isSaved: records.length > 0 });
    }

    const assignedRooms = isAssignedWarden(req) ? await getAssignedRooms(req) : await HostelRoom.find().lean();
    if (!assignedRooms.length) return res.status(200).json({ success: true, date, totalResidents: 0, records: [], isSaved: false, rooms: [] });
    const allowedPairs = assignedRooms.filter((room) => (!block || block === 'ALL' || room.blockName === block) && (!roomNo || room.roomNo === roomNo));
    const residentQuery = { status: 'ACTIVE_RESIDENT', $or: allowedPairs.map((room) => ({ blockName: room.blockName, roomNo: room.roomNo })) };
    const residents = allowedPairs.length ? await HostelAllocation.find(residentQuery).sort({ blockName: 1, roomNo: 1, studentName: 1 }) : [];
    const attendanceQuery = { date };
    if (isAssignedWarden(req)) attendanceQuery.wardenEmail = String(req.user.email || '').toLowerCase().trim();
    const attendanceDocs = isAssignedWarden(req) ? await HostelAttendance.find({ $or: [{ date, wardenEmail: String(req.user.email || '').toLowerCase().trim() }, { date, wardenEmail: { $exists: false } }] }) : await HostelAttendance.find(attendanceQuery);
    const savedByRoll = new Map();
    attendanceDocs.flatMap((doc) => doc.records || []).forEach((record) => savedByRoll.set(String(record.studentRoll), record.toObject ? record.toObject() : record));
    const records = residents.map((resident) => {
      const saved = savedByRoll.get(String(resident.studentRoll));
      return saved ? { ...saved, blockName: resident.blockName, roomNo: resident.roomNo } : {
        studentName: resident.studentName, studentRoll: resident.studentRoll, blockName: resident.blockName,
        roomNo: resident.roomNo, status: 'PRESENT', time: '09:30 PM', remarks: '',
      };
    });
    res.status(200).json({ success: true, date, totalResidents: residents.length, records, isSaved: records.some((record) => savedByRoll.has(String(record.studentRoll))), rooms: allowedPairs.map(({ blockName: blockValue, roomNo: roomValue }) => ({ blockName: blockValue, roomNo: roomValue })) });
  } catch (error) {
    next(error);
  }
};

exports.saveAttendance = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { date, records, verifiedBy, blockName, roomNo } = req.body;
    if (!date || !records || !Array.isArray(records)) {
      return res.status(400).json({ success: false, message: 'Date and attendance records array are required.' });
    }

    const wardenEmail = isAssignedWarden(req) ? String(req.user.email || '').toLowerCase().trim() : '';
    const assignedRooms = isAssignedWarden(req) ? await getAssignedRooms(req) : await HostelRoom.find().lean();
    if (!assignedRooms.length) return res.status(403).json({ success: false, message: 'No hostel rooms are assigned to this warden.' });
    const roomPairs = new Set(assignedRooms.map((room) => `${room.blockName}::${room.roomNo}`));
    const normalizedRecords = records.map((record) => ({ ...record, blockName: record.blockName || blockName || '', roomNo: record.roomNo || roomNo || '' }));
    if (normalizedRecords.some((record) => !roomPairs.has(`${record.blockName}::${record.roomNo}`))) return res.status(403).json({ success: false, message: 'Attendance includes a room outside your assigned hostel rooms.' });
    const groupedRecords = new Map();
    normalizedRecords.forEach((record) => {
      const key = `${record.blockName}::${record.roomNo}`;
      groupedRecords.set(key, [...(groupedRecords.get(key) || []), record]);
    });
    const attendanceDocs = await Promise.all(Array.from(groupedRecords, async ([key, roomRecords]) => {
      const [blockValue, roomValue] = key.split('::');
      return HostelAttendance.findOneAndUpdate({ date, wardenEmail, blockName: blockValue, roomNo: roomValue }, {
        date,
        wardenEmail,
        wardenName: isAssignedWarden(req) ? req.user.name || '' : '',
        blockName: blockValue,
        roomNo: roomValue,
        records: roomRecords,
        verifiedBy: isAssignedWarden(req) ? req.user.name || 'Hostel Warden' : verifiedBy || 'Hostel Warden',
      }, { upsert: true, new: true });
    }));

    res.status(200).json({
      success: true,
      message: `Night roll call for ${date} successfully recorded (${records.length} residents verified).`,
      attendance: attendanceDocs,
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
    } else if (isAssignedWarden(req)) {
      const assignedRooms = await getAssignedRooms(req);
      if (!assignedRooms.length) return res.status(200).json({ success: true, count: 0, data: [], outpasses: [] });
      query.$and = [{ $or: assignedRooms.map((room) => ({ blockName: room.blockName, roomNo: room.roomNo })) }];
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
    let allocation = null;
    if (isWarden(req)) {
      resident = studentRoll ? await Student.findOne({ studentType: 'Hostel', $or: [{ rollNo: String(studentRoll).trim() }, { studentId: String(studentRoll).trim() }] }) : null;
      if (!resident) return res.status(404).json({ success: false, message: 'Select an enrolled hostel resident.' });
      allocation = await HostelAllocation.findOne({ status: 'ACTIVE_RESIDENT', $or: [{ studentId: resident._id }, { studentRoll: resident.rollNo || resident.studentId }] });
      if (!allocation) return res.status(404).json({ success: false, message: 'The selected student has no active hostel room allocation.' });
      if (isAssignedWarden(req)) {
        const room = await HostelRoom.findOne({ blockName: allocation.blockName, roomNo: allocation.roomNo });
        if (!isRoomAssignedToWarden(req, room)) return res.status(403).json({ success: false, message: 'You can issue passes only for residents in your assigned rooms.' });
      }
    } else {
      const resolved = await resolveResident(req);
      resident = resolved.student;
      if (!resident || (req.user?.role === 'PARENT' && resolved.awaitingApproval)) {
        return res.status(403).json({ success: false, message: 'Your account must be linked to an approved hostel resident.' });
      }
      allocation = await HostelAllocation.findOne({ status: 'ACTIVE_RESIDENT', $or: [{ studentId: resident._id }, { studentRoll: resident.rollNo || resident.studentId }] });
      if (!allocation) return res.status(403).json({ success: false, message: 'An active hostel room allocation is required to request an outpass.' });
      studentName = resident.name;
      studentRoll = allocation.studentRoll;
      roomNo = allocation.roomNo;
      blockName = allocation.blockName;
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
      studentRoll: allocation.studentRoll,
      roomNo: allocation.roomNo,
      blockName: allocation.blockName,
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
    const institutionSettings = await InstitutionSetting.findOne().select('enableHostelVisitors hostelVisitorRules');
    if (!institutionSettings?.enableHostelVisitors) return res.status(403).json({ success: false, message: 'Hostel visitor management is disabled by the institution administrator.' });

    const { status, search } = req.query;
    const query = {};

    if (isAssignedWarden(req)) {
      const assignedRooms = await getAssignedRooms(req);
      if (!assignedRooms.length) return res.status(200).json({ success: true, count: 0, data: [], visitors: [], visitorRules: institutionSettings.hostelVisitorRules || '' });
      query.$and = [{ $or: assignedRooms.map((room) => ({ blockName: room.blockName, roomNo: room.roomNo })) }];
    }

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
      visitorRules: institutionSettings.hostelVisitorRules || '',
    });
  } catch (error) {
    next(error);
  }
};

exports.createVisitor = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;
    const institutionSettings = await InstitutionSetting.findOne().select('enableHostelVisitors');
    if (!institutionSettings?.enableHostelVisitors) return res.status(403).json({ success: false, message: 'Hostel visitor management is disabled by the institution administrator.' });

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

    if (!visitorName || !visitorPhone || !residentRoll) {
      return res.status(400).json({
        success: false,
        message: 'Visitor Name, Phone, and Resident Visited are required.',
      });
    }

    const allocation = await HostelAllocation.findOne({ status: 'ACTIVE_RESIDENT', studentRoll: String(residentRoll).trim() });
    if (!allocation) return res.status(404).json({ success: false, message: 'Select an active hostel resident from the institution roster.' });
    if (isAssignedWarden(req)) {
      const room = await HostelRoom.findOne({ blockName: allocation.blockName, roomNo: allocation.roomNo });
      if (!isRoomAssignedToWarden(req, room)) return res.status(403).json({ success: false, message: 'You can register visitors only for residents in your assigned rooms.' });
    }

    const visitorPass = `VIS-${Math.floor(1000 + Math.random() * 9000)}`;

    const visitor = await HostelVisitor.create({
      visitorPass,
      visitorName: visitorName.trim(),
      visitorPhone: visitorPhone.trim(),
      idProofType: idProofType || 'Government ID',
      relationship: relationship || 'Parent / Guardian',
      residentName: allocation.studentName,
      residentRoll: allocation.studentRoll,
      roomNo: allocation.roomNo,
      blockName: allocation.blockName,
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
    const institutionSettings = await InstitutionSetting.findOne().select('enableHostelVisitors');
    if (!institutionSettings?.enableHostelVisitors) return res.status(403).json({ success: false, message: 'Hostel visitor management is disabled by the institution administrator.' });

    const visitor = await HostelVisitor.findById(req.params.id);
    if (!visitor) {
      return res.status(404).json({ success: false, message: 'Visitor record not found.' });
    }
    if (isAssignedWarden(req)) {
      const room = await HostelRoom.findOne({ blockName: visitor.blockName, roomNo: visitor.roomNo });
      if (!isRoomAssignedToWarden(req, room)) return res.status(403).json({ success: false, message: 'You can update visitors only for your assigned rooms.' });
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

