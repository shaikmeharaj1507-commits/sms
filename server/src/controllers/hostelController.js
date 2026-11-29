const mongoose = require('mongoose');
const HostelRoom = require('../models/HostelRoom');
const HostelAllocation = require('../models/HostelAllocation');
const HostelAttendance = require('../models/HostelAttendance');
const HostelOutpass = require('../models/HostelOutpass');
const HostelComplaint = require('../models/HostelComplaint');
const HostelVisitor = require('../models/HostelVisitor');
const HostelMess = require('../models/HostelMess');
const HostelAnnouncement = require('../models/HostelAnnouncement');
const Student = require('../models/Student');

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

// Auto-seed default rooms if collection is empty
const ensureDefaultRooms = async () => {
  const count = await HostelRoom.countDocuments();
  if (count === 0) {
    const defaultRooms = [
      { blockName: 'Tagore Boys Hostel (Block A)', roomNo: 'Room 101', floor: 'Ground Floor', roomType: 'Double', capacity: 2, occupied: 2, status: 'FULL', amenities: ['Wi-Fi', 'Attached Bath', 'Study Table'], wardenName: 'Shri K. L. Sharma', wardenPhone: '+91 98765 11111', curfewTime: '09:30 PM' },
      { blockName: 'Tagore Boys Hostel (Block A)', roomNo: 'Room 102', floor: 'Ground Floor', roomType: 'Double', capacity: 2, occupied: 1, status: 'AVAILABLE', amenities: ['Wi-Fi', 'Attached Bath', 'Study Table'], wardenName: 'Shri K. L. Sharma', wardenPhone: '+91 98765 11111', curfewTime: '09:30 PM' },
      { blockName: 'Tagore Boys Hostel (Block A)', roomNo: 'Room 204', floor: '2nd Floor', roomType: 'Double', capacity: 2, occupied: 1, status: 'AVAILABLE', amenities: ['Wi-Fi', 'Attached Bath', 'Balcony', 'Study Table'], wardenName: 'Shri K. L. Sharma', wardenPhone: '+91 98765 11111', curfewTime: '09:30 PM' },
      { blockName: 'Tagore Boys Hostel (Block A)', roomNo: 'Room 205', floor: '2nd Floor', roomType: 'Triple', capacity: 3, occupied: 2, status: 'AVAILABLE', amenities: ['Wi-Fi', 'Balcony', 'Study Table'], wardenName: 'Shri K. L. Sharma', wardenPhone: '+91 98765 11111', curfewTime: '09:30 PM' },
      { blockName: 'Sarojini Girls Hostel (Block B)', roomNo: 'Room 108', floor: '1st Floor', roomType: 'Double', capacity: 2, occupied: 2, status: 'FULL', amenities: ['Wi-Fi', 'Attached Bath', 'Geyser', 'Study Table'], wardenName: 'Mrs. Sunita Verma', wardenPhone: '+91 98765 11112', curfewTime: '09:00 PM' },
      { blockName: 'Sarojini Girls Hostel (Block B)', roomNo: 'Room 109', floor: '1st Floor', roomType: 'Double', capacity: 2, occupied: 1, status: 'AVAILABLE', amenities: ['Wi-Fi', 'Attached Bath', 'Study Table'], wardenName: 'Mrs. Sunita Verma', wardenPhone: '+91 98765 11112', curfewTime: '09:00 PM' },
      { blockName: 'Sarojini Girls Hostel (Block B)', roomNo: 'Room 210', floor: '2nd Floor', roomType: 'Single', capacity: 1, occupied: 0, status: 'AVAILABLE', amenities: ['Wi-Fi', 'Attached Bath', 'Balcony', 'Study Table'], wardenName: 'Mrs. Sunita Verma', wardenPhone: '+91 98765 11112', curfewTime: '09:00 PM' },
      { blockName: 'Ramanujan Scholars (Block C)', roomNo: 'Room 301', floor: '3rd Floor', roomType: 'Single', capacity: 1, occupied: 1, status: 'FULL', amenities: ['High-speed LAN', 'Attached Bath', 'AC', 'Library Desk'], wardenName: 'Dr. Alok Nath', wardenPhone: '+91 98765 11113', curfewTime: '10:00 PM' },
      { blockName: 'Ramanujan Scholars (Block C)', roomNo: 'Room 302', floor: '3rd Floor', roomType: 'Double', capacity: 2, occupied: 0, status: 'AVAILABLE', amenities: ['Wi-Fi', 'Attached Bath', 'AC', 'Study Table'], wardenName: 'Dr. Alok Nath', wardenPhone: '+91 98765 11113', curfewTime: '10:00 PM' },
    ];
    await HostelRoom.insertMany(defaultRooms);
  }
};

// Auto-seed default mess menu if empty
const ensureDefaultMess = async () => {
  const count = await HostelMess.countDocuments();
  if (count === 0) {
    const days = [
      { day: 'Monday', breakfast: 'Poha, Boiled Sprouts, Jalebi, Masala Tea / Milk', lunch: 'Dal Fry, Jeera Rice, Aloo Gobi Matar, Phulka, Curd, Salad', snacks: 'Veg Cutlet, Green Chutney, Tea / Coffee', dinner: 'Dal Tadka, Steamed Rice, Mix Veg Curry, Roti, Gulab Jamun', specialDiet: 'Fresh Banana & Boiled Eggs' },
      { day: 'Tuesday', breakfast: 'Idli, Medu Vada, Coconut Chutney, Sambhar, Filter Coffee', lunch: 'Rajma Masala, Steamed Basmati Rice, Bhindi Masala, Chapati, Boondi Raita', snacks: 'Samosa, Mint Chutney, Tea', dinner: 'Kadhi Pakora, Rice, Jeera Aloo, Roti, Fruit Custard', specialDiet: 'Boiled Chickpea Salad' },
      { day: 'Wednesday', breakfast: 'Aloo Paratha, Butter, Pickle, Dahi, Masala Chai', lunch: 'Chole Masala, Bhature / Rice, Baingan Bharta, Salad, Buttermilk', snacks: 'Bread Pakora, Tomato Sauce, Tea / Coffee', dinner: 'Egg Curry / Paneer Lababdar, Rice, Tandoori Roti, Halwa', specialDiet: 'Double Boiled Egg' },
      { day: 'Thursday', breakfast: 'Upma, Coconut Chutney, Banana, Tea / Bournvita', lunch: 'Yellow Moong Dal, Steamed Rice, Dum Aloo, Phulka, Cucumber Raita', snacks: 'Bhel Puri, Masala Tea', dinner: 'Dal Makhani, Jeera Pulao, Paneer Do Pyaza, Butter Naan, Ice Cream', specialDiet: 'Sprouted Moong' },
      { day: 'Friday', breakfast: 'Masala Dosa, Sambhar, Tomato Chutney, Filter Coffee', lunch: 'Dal Palak, Rice, Sev Tamatar, Roti, Curd, Roasted Papad', snacks: 'Kachori, Sweet Chutney, Tea', dinner: 'Veg Biryani / Chicken Biryani (Special), Mirchi Ka Salan, Raita, Rasgulla', specialDiet: 'Chicken / Soya Chaap' },
      { day: 'Saturday', breakfast: 'Poori, Aloo Tamatar Curry, Suji Halwa, Tea / Milk', lunch: 'Black Chana Curry, Steamed Rice, Seasonal Veg Fry, Chapati, Salad', snacks: 'Biscuits, Roasted Makhana, Tea / Coffee', dinner: 'Lauki Kofta Curry, Dal Tadka, Rice, Phulka, Fruit Salad', specialDiet: 'Boiled Eggs' },
      { day: 'Sunday', breakfast: 'Chole Kulche, Pickle, Fresh Juice, Masala Tea', lunch: 'Special Festive Pulao, Paneer Tikka Masala, Malai Kofta, Naan, Gulab Jamun', snacks: 'Pav Bhaji, Lemon Water / Tea', dinner: 'Khichdi, Kadhi, Papad, Achar, Ghee, Jaggery / Sweet', specialDiet: 'Seasonal Fresh Fruits' },
    ];
    await HostelMess.create({
      weekLabel: 'Academic Term 2026-27 Master Menu',
      schedule: days,
      timings: {
        breakfast: '07:30 AM - 09:00 AM',
        lunch: '12:30 PM - 02:30 PM',
        snacks: '05:00 PM - 06:00 PM',
        dinner: '08:00 PM - 09:30 PM',
      },
      specialNotices: [
        'Sunday Special Dinner: Festive Thali & Dessert at 08:00 PM.',
        'Mess Committee monthly review meeting every 1st Saturday at 04:00 PM.',
      ],
    });
  }
};

// -------------------------------------------------------------
// 1. DASHBOARD OVERVIEW
// -------------------------------------------------------------
exports.getDashboardStats = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;
    await ensureDefaultRooms();
    await ensureDefaultMess();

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
    await ensureDefaultRooms();

    const { search, block, status } = req.query;
    const query = {};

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

    let residents = await HostelAllocation.find(query).sort({ studentName: 1 });

    // If zero allocations exist, check Student DB where studentType === 'Hostel' and auto-sync
    if (residents.length === 0 && !search && (!block || block === 'ALL')) {
      const hostelStudents = await Student.find({ studentType: 'Hostel' });
      if (hostelStudents.length > 0) {
        const toCreate = hostelStudents.map((s, idx) => ({
          studentId: s._id,
          studentName: s.name,
          studentRoll: s.rollNo || String(1040 + idx),
          studentEmail: s.email,
          studentPhone: s.phone || '+91 98765 43210',
          gradeClass: s.gradeClass || 'Grade 10',
          section: s.section || 'A',
          blockName: s.hostelBlock || 'Tagore Boys Hostel (Block A)',
          roomNo: s.hostelRoom || `Room ${201 + (idx % 5)}`,
          bedNo: `Bed ${(idx % 2) + 1}`,
          checkInDate: '2026-08-01',
          guardianName: 'Guardian',
          guardianPhone: s.phone || '+91 98765 00000',
          guardianRelation: 'Parent',
          status: 'ACTIVE_RESIDENT',
        }));
        residents = await HostelAllocation.insertMany(toCreate);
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

    const allocation = await HostelAllocation.create({
      studentName: studentName.trim(),
      studentRoll: studentRoll.trim(),
      studentEmail: studentEmail ? studentEmail.trim() : '',
      studentPhone: studentPhone ? studentPhone.trim() : '+91 98765 43210',
      gradeClass: gradeClass || 'Grade 10',
      section: section || 'A',
      blockName: blockName.trim(),
      roomNo: roomNo.trim(),
      bedNo: bedNo ? bedNo.trim() : 'Bed 1',
      checkInDate: checkInDate || new Date().toISOString().split('T')[0],
      guardianName: guardianName ? guardianName.trim() : 'Parent',
      guardianPhone: guardianPhone ? guardianPhone.trim() : '+91 98765 00000',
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

    res.status(201).json({
      success: true,
      message: `Resident ${studentName} successfully registered into ${blockName} (${roomNo})!`,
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
    await ensureDefaultRooms();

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

    const { blockName, roomNo, floor, roomType, capacity, amenities, wardenName, wardenPhone, curfewTime } = req.body;
    if (!blockName || !roomNo) {
      return res.status(400).json({ success: false, message: 'Block Name and Room Number are required.' });
    }

    const existing = await HostelRoom.findOne({ blockName: blockName.trim(), roomNo: roomNo.trim() });
    if (existing) {
      return res.status(400).json({ success: false, message: `${roomNo} already exists in ${blockName}.` });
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
      wardenName: wardenName || 'Shri K. L. Sharma',
      wardenPhone: wardenPhone || '+91 98765 11111',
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

    const room = await HostelRoom.findByIdAndUpdate(req.params.id, req.body, { new: true });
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

    const {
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

    if (!studentName || !departureDate || !expectedReturnDate || !reason) {
      return res.status(400).json({
        success: false,
        message: 'Student Name, Departure Date, Return Date, and Reason are required.',
      });
    }

    const passNumber = `GP-${Math.floor(1000 + Math.random() * 9000)}`;

    const outpass = await HostelOutpass.create({
      passNumber,
      studentName: studentName.trim(),
      studentRoll: studentRoll ? studentRoll.trim() : '1041',
      roomNo: roomNo || 'Room 204',
      blockName: blockName || 'Tagore Boys Hostel (Block A)',
      outpassType: outpassType || 'DAY_OUT',
      departureDate,
      departureTime: departureTime || '04:00 PM',
      expectedReturnDate,
      expectedReturnTime: expectedReturnTime || '08:30 PM',
      reason: reason.trim(),
      guardianContact: guardianContact || '+91 98765 43210',
      status: 'APPROVED',
      approvedBy: 'Hostel Warden',
      remarks: 'Verified by Chief Warden Desk',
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

    const { residentName, residentRoll, roomNo, blockName, category, priority, description, assignedStaff } = req.body;
    if (!residentName || !roomNo || !description) {
      return res.status(400).json({
        success: false,
        message: 'Resident Name, Room Number, and Complaint Description are required.',
      });
    }

    const ticketId = `TKT-${(category || 'FAC').slice(0, 4).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;

    const complaint = await HostelComplaint.create({
      ticketId,
      residentName: residentName.trim(),
      residentRoll: residentRoll ? residentRoll.trim() : '1041',
      roomNo: roomNo.trim(),
      blockName: blockName || 'Tagore Boys Hostel (Block A)',
      category: category || 'Electrical',
      priority: priority || 'MEDIUM',
      description: description.trim(),
      status: 'OPEN',
      assignedStaff: assignedStaff || 'Campus Maintenance Team',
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
      idProofType: idProofType || 'Aadhaar Card',
      relationship: relationship || 'Parent',
      residentName: residentName.trim(),
      residentRoll: residentRoll ? residentRoll.trim() : '',
      roomNo: roomNo || 'Room 204',
      blockName: blockName || 'Tagore Boys Hostel (Block A)',
      purpose: purpose || 'Family visit',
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
    await ensureDefaultMess();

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

    const { category } = req.query;
    const query = {};
    if (category && category !== 'ALL') {
      query.category = category;
    }

    const announcements = await HostelAnnouncement.find(query).sort({ isPinned: -1, createdAt: -1 });

    res.status(200).json({
      success: true,
      count: announcements.length,
      data: announcements,
      announcements,
    });
  } catch (error) {
    next(error);
  }
};

exports.createAnnouncement = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { title, category, targetAudience, priority, content, postedBy, isPinned } = req.body;
    if (!title || !content) {
      return res.status(400).json({ success: false, message: 'Announcement Title and Content are required.' });
    }

    const announcement = await HostelAnnouncement.create({
      title: title.trim(),
      category: category || 'General',
      targetAudience: targetAudience || 'All Hostel Blocks',
      priority: priority || 'NORMAL',
      content: content.trim(),
      postedBy: postedBy || 'Chief Hostel Warden',
      date: new Date().toISOString().split('T')[0],
      isPinned: Boolean(isPinned),
    });

    res.status(201).json({
      success: true,
      message: 'Hostel announcement broadcasted successfully!',
      announcement,
    });
  } catch (error) {
    next(error);
  }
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
exports.getReportsData = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const [residents, rooms, attendances, outpasses, complaints] = await Promise.all([
      HostelAllocation.find().sort({ studentName: 1 }),
      HostelRoom.find().sort({ blockName: 1, roomNo: 1 }),
      HostelAttendance.find().sort({ date: -1 }).limit(10),
      HostelOutpass.find().sort({ createdAt: -1 }),
      HostelComplaint.find().sort({ createdAt: -1 }),
    ]);

    res.status(200).json({
      success: true,
      residents,
      rooms,
      attendances,
      outpasses,
      complaints,
    });
  } catch (error) {
    next(error);
  }
};
