const TransportRoute = require('../models/TransportRoute');
const TransportVehicle = require('../models/TransportVehicle');
const TransportTrip = require('../models/TransportTrip');
const VehicleMaintenanceLog = require('../models/VehicleMaintenanceLog');
const Student = require('../models/Student');
const { resolveStudentForUser } = require('../utils/resolveStudentForUser');
const { logAudit } = require('../utils/auditLogger');
const { emitRealtimeEvent } = require('../utils/realtimeEvents');

exports.getTransportDashboard = async (req, res, next) => {
  try {
    const todayStr = new Date().toISOString().split('T')[0];
    const [routes, vehicles, dayScholars, scheduledTrips, maintenanceLogs] = await Promise.all([
      TransportRoute.find().sort({ routeName: 1 }),
      TransportVehicle.find().sort({ vehicleCode: 1 }),
      Student.find({ studentType: 'Day Scholar' }),
      TransportTrip.find().sort({ date: -1, createdAt: -1 }).limit(40),
      VehicleMaintenanceLog.find().sort({ serviceDate: -1, createdAt: -1 }).limit(50),
    ]);

    const todayTrips = scheduledTrips.filter((t) => t.date === todayStr);
    const inTransit = vehicles.filter((v) => v.status === 'EN_ROUTE').length;
    const maintenance = vehicles.filter((v) => v.status === 'MAINTENANCE').length;
    const activeTripsCount = todayTrips.filter((t) =>
      ['BOARDING', 'IN_TRANSIT', 'DELAYED'].includes(t.status)
    ).length;
    const scheduledTripsCount = scheduledTrips.filter((t) => t.status === 'SCHEDULED').length;

    const totalFuelCost = maintenanceLogs
      .filter((l) => l.logType === 'FUEL')
      .reduce((sum, l) => sum + (Number(l.cost) || 0), 0);
    const totalMaintenanceCost = maintenanceLogs
      .filter((l) => l.logType !== 'FUEL')
      .reduce((sum, l) => sum + (Number(l.cost) || 0), 0);

    res.status(200).json({
      success: true,
      data: {
        activeRoutesCount: routes.length,
        totalVehiclesCount: vehicles.length,
        inTransitCount: inTransit,
        maintenanceCount: maintenance,
        allocatedStudentsCount: dayScholars.length,
        activeTripsCount,
        scheduledTripsCount,
        todayTripsCount: todayTrips.length,
        totalFuelCost,
        totalMaintenanceCost,
        totalFleetExpense: totalFuelCost + totalMaintenanceCost,
        routes,
        vehicles,
        todayTrips,
        scheduledTrips,
        maintenanceLogs,
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.getRoutes = async (req, res, next) => {
  try {
    const [routes, dayScholars] = await Promise.all([
      TransportRoute.find().sort({ routeName: 1 }),
      Student.find({ studentType: 'Day Scholar' }).select('name rollNo gradeClass section busRoute busNumber busStop address email parentEmail'),
    ]);

    const enrichedRoutes = routes.map((r) => {
      const commuters = dayScholars.filter(
        (s) =>
          (s.busRoute || '').toLowerCase().trim() === r.routeName.toLowerCase().trim() ||
          (s.busRoute && r.routeName.toLowerCase().includes(s.busRoute.toLowerCase().trim())) ||
          (s.busNumber && r.vehicleNo && s.busNumber.toUpperCase().trim() === r.vehicleNo.toUpperCase().trim())
      );
      return {
        ...r.toObject(),
        allocatedStudents: commuters.length,
        commuters,
      };
    });

    res.status(200).json({ success: true, count: enrichedRoutes.length, data: enrichedRoutes, routes: enrichedRoutes });
  } catch (err) {
    next(err);
  }
};

exports.createRoute = async (req, res, next) => {
  try {
    const { routeName, vehicleNo, driver, phone, morningPickup, eveningDrop, stops, capacity } = req.body;
    if (!routeName || !vehicleNo || !driver || !phone) {
      return res.status(400).json({ success: false, message: 'Route name, vehicle number, driver name, and phone are required.' });
    }
    const route = await TransportRoute.create({
      routeName: routeName.trim(),
      vehicleNo: vehicleNo.trim().toUpperCase(),
      driver: driver.trim(),
      phone: phone.trim(),
      morningPickup: morningPickup || '07:30 AM',
      eveningDrop: eveningDrop || '03:45 PM',
      stops: stops || '',
      capacity: Number(capacity) || 40,
    });
    await logAudit({
      actor: req.user?.name || 'Transport Manager',
      actorEmail: req.user?.email,
      actorRole: req.user?.role,
      action: 'CREATE_TRANSPORT_ROUTE',
      resource: `${route.routeName} (${route.vehicleNo})`,
      req,
    });
    emitRealtimeEvent({
      event: 'transport_updated',
      roles: ['TRANSPORT_MANAGER', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'STUDENT', 'PARENT'],
      data: { action: 'ROUTE_CREATED', routeId: route._id },
    });
    res.status(201).json({ success: true, message: 'Transport route created successfully!', data: route });
  } catch (err) {
    next(err);
  }
};

exports.deleteRoute = async (req, res, next) => {
  try {
    const route = await TransportRoute.findByIdAndDelete(req.params.id);
    if (!route) return res.status(404).json({ success: false, message: 'Route not found.' });
    emitRealtimeEvent({
      event: 'transport_updated',
      roles: ['TRANSPORT_MANAGER', 'INSTITUTION_ADMIN', 'PRINCIPAL'],
      data: { action: 'ROUTE_DELETED', routeId: route._id },
    });
    res.status(200).json({ success: true, message: 'Transport route removed.' });
  } catch (err) {
    next(err);
  }
};

exports.getVehicles = async (req, res, next) => {
  try {
    const vehicles = await TransportVehicle.find().sort({ vehicleCode: 1 });
    res.status(200).json({ success: true, count: vehicles.length, data: vehicles, vehicles });
  } catch (err) {
    next(err);
  }
};

exports.createVehicle = async (req, res, next) => {
  try {
    const { registrationNo, model, driverName, driverPhone, routeName, fuelLevel, status, location, currentSpeed } = req.body;
    if (!registrationNo || !driverName || !driverPhone) {
      return res.status(400).json({ success: false, message: 'Registration number, driver name, and phone are required.' });
    }
    const count = await TransportVehicle.countDocuments();
    const vehicleCode = `BUS-${String(count + 1).padStart(2, '0')}`;

    const vehicle = await TransportVehicle.create({
      vehicleCode,
      registrationNo: registrationNo.trim().toUpperCase(),
      model: model || 'Campus Bus',
      driverName: driverName.trim(),
      driverPhone: driverPhone.trim(),
      routeName: routeName || 'Unassigned',
      fuelLevel: fuelLevel || '100%',
      status: status || 'IDLE_CAMPUS',
      location: location || 'Campus Depot',
      currentSpeed: currentSpeed || '0 km/h',
    });

    await logAudit({
      actor: req.user?.name || 'Transport Manager',
      actorEmail: req.user?.email,
      actorRole: req.user?.role,
      action: 'REGISTER_VEHICLE',
      resource: `${vehicle.vehicleCode} (${vehicle.registrationNo})`,
      req,
    });
    emitRealtimeEvent({
      event: 'transport_updated',
      roles: ['TRANSPORT_MANAGER', 'INSTITUTION_ADMIN', 'PRINCIPAL'],
      data: { action: 'VEHICLE_CREATED', vehicleId: vehicle._id },
    });

    res.status(201).json({ success: true, message: `Vehicle ${vehicleCode} registered successfully!`, data: vehicle });
  } catch (err) {
    next(err);
  }
};

exports.updateVehicle = async (req, res, next) => {
  try {
    const vehicle = await TransportVehicle.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!vehicle) return res.status(404).json({ success: false, message: 'Vehicle not found.' });
    emitRealtimeEvent({
      event: 'transport_updated',
      roles: ['TRANSPORT_MANAGER', 'INSTITUTION_ADMIN', 'PRINCIPAL'],
      data: { action: 'VEHICLE_UPDATED', vehicleId: vehicle._id },
    });
    res.status(200).json({ success: true, message: 'Vehicle telemetry updated.', data: vehicle });
  } catch (err) {
    next(err);
  }
};

exports.deleteVehicle = async (req, res, next) => {
  try {
    const vehicle = await TransportVehicle.findByIdAndDelete(req.params.id);
    if (!vehicle) return res.status(404).json({ success: false, message: 'Vehicle not found.' });
    res.status(200).json({ success: true, message: 'Vehicle removed from fleet.' });
  } catch (err) {
    next(err);
  }
};

// Live Daily Bus Trips & Boarding Operations (TRANSPORT_MANAGER)
exports.getTrips = async (req, res, next) => {
  try {
    const { date } = req.query;
    const filter = date ? { date: String(date) } : {};
    const trips = await TransportTrip.find(filter).sort({ date: -1, createdAt: -1 }).limit(30);
    res.status(200).json({ success: true, count: trips.length, trips, data: trips });
  } catch (err) {
    next(err);
  }
};

exports.getMyTrip = async (req, res, next) => {
  try {
    const { student, awaitingApproval } = await resolveStudentForUser(req.user);
    if (!student || (req.user?.role === 'PARENT' && awaitingApproval)) {
      return res.status(200).json({ success: true, awaitingApproval: Boolean(awaitingApproval), trips: [], student: null });
    }
    if (student.studentType !== 'Day Scholar') {
      return res.status(200).json({ success: true, awaitingApproval: false, trips: [], student });
    }

    const todayStr = new Date().toISOString().split('T')[0];
    const matchConditions = [];
    if (student.busRoute) {
      matchConditions.push({ routeName: { $regex: new RegExp(student.busRoute.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') } });
    }
    if (student.busNumber) {
      matchConditions.push({ vehicleNo: student.busNumber.trim().toUpperCase() });
    }
    if (matchConditions.length === 0) {
      return res.status(200).json({ success: true, awaitingApproval: false, trips: [], student });
    }

    const trips = await TransportTrip.find({
      date: todayStr,
      $or: matchConditions,
    }).sort({ createdAt: -1 });

    res.status(200).json({ success: true, awaitingApproval: false, trips, student });
  } catch (err) {
    next(err);
  }
};

exports.scheduleTrip = async (req, res, next) => {
  try {
    const {
      location,
      routeId,
      routeName,
      vehicleId,
      vehicleNo,
      driverName,
      driverPhone,
      direction = 'MORNING_PICKUP',
      date,
      departureTime = '07:30 AM',
      arrivalTime = '',
      notes = '',
    } = req.body;

    let resolvedLocation = String(location || '').trim();
    let resolvedRouteName = String(routeName || '').trim();
    let resolvedVehicleNo = String(vehicleNo || '').trim().toUpperCase();
    let resolvedVehicleCode = '';
    let resolvedDriver = String(driverName || '').trim();
    let resolvedPhone = String(driverPhone || '').trim();
    let resolvedCapacity = 40;

    if (routeId) {
      const routeDoc = await TransportRoute.findById(routeId);
      if (!routeDoc) return res.status(404).json({ success: false, message: 'Selected route not found.' });
      resolvedRouteName = resolvedRouteName || routeDoc.routeName;
      resolvedLocation = resolvedLocation || routeDoc.stops || routeDoc.routeName;
      resolvedVehicleNo = resolvedVehicleNo || routeDoc.vehicleNo;
      resolvedDriver = resolvedDriver || routeDoc.driver;
      resolvedPhone = resolvedPhone || routeDoc.phone || '';
      resolvedCapacity = Number(routeDoc.capacity) || 40;
    }

    if (vehicleId) {
      const vehicleDoc = await TransportVehicle.findById(vehicleId);
      if (!vehicleDoc) return res.status(404).json({ success: false, message: 'Selected bus vehicle not found.' });
      resolvedVehicleNo = vehicleDoc.registrationNo;
      resolvedVehicleCode = vehicleDoc.vehicleCode || '';
      resolvedDriver = resolvedDriver || vehicleDoc.driverName || '';
      resolvedPhone = resolvedPhone || vehicleDoc.driverPhone || '';
      resolvedRouteName = resolvedRouteName || (vehicleDoc.routeName !== 'Unassigned' ? vehicleDoc.routeName : '');
    }

    if (!resolvedLocation && !resolvedRouteName) {
      return res.status(400).json({ success: false, message: 'Trip location or route is required.' });
    }
    if (!resolvedVehicleNo) {
      return res.status(400).json({ success: false, message: 'Please provide or select a bus for this location.' });
    }

    const tripDate = String(date || new Date().toISOString().split('T')[0]).trim();
    const trip = await TransportTrip.create({
      routeId: routeId || null,
      routeName: resolvedRouteName || resolvedLocation,
      location: resolvedLocation || resolvedRouteName,
      vehicleId: vehicleId || null,
      vehicleCode: resolvedVehicleCode,
      vehicleNo: resolvedVehicleNo,
      driverName: resolvedDriver || 'Assigned Driver',
      driverPhone: resolvedPhone,
      capacity: resolvedCapacity,
      direction: ['MORNING_PICKUP', 'EVENING_DROP', 'SPECIAL_TRIP'].includes(direction)
        ? direction
        : 'MORNING_PICKUP',
      date: tripDate,
      departureTime: String(departureTime || '07:30 AM').trim(),
      arrivalTime: String(arrivalTime || '').trim(),
      status: 'SCHEDULED',
      currentStop: resolvedLocation || resolvedRouteName,
      notes: String(notes || '').trim(),
      startedBy: req.user?.name || 'Transport Manager',
    });

    await logAudit({
      actor: req.user?.name || 'Transport Manager',
      actorEmail: req.user?.email,
      actorRole: req.user?.role,
      action: 'SCHEDULE_BUS_TRIP',
      resource: `${trip.location} -> ${trip.vehicleNo} (${trip.date} ${trip.departureTime})`,
      req,
    });

    emitRealtimeEvent({
      event: 'transport_updated',
      roles: ['TRANSPORT_MANAGER', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'STUDENT', 'PARENT'],
      data: { action: 'TRIP_SCHEDULED', tripId: trip._id, location: trip.location, vehicleNo: trip.vehicleNo },
    });

    res.status(201).json({
      success: true,
      message: `Scheduled bus ${trip.vehicleNo} for ${trip.location} on ${trip.date} (${trip.departureTime}).`,
      data: trip,
      trip,
    });
  } catch (err) {
    next(err);
  }
};

exports.updateScheduledTrip = async (req, res, next) => {
  try {
    const trip = await TransportTrip.findById(req.params.id);
    if (!trip) return res.status(404).json({ success: false, message: 'Scheduled trip not found.' });

    const { location, routeName, vehicleId, vehicleNo, driverName, driverPhone, direction, date, departureTime, arrivalTime, status, notes } = req.body;

    if (vehicleId) {
      const v = await TransportVehicle.findById(vehicleId);
      if (v) {
        trip.vehicleId = v._id;
        trip.vehicleCode = v.vehicleCode || '';
        trip.vehicleNo = v.registrationNo;
        trip.driverName = driverName || v.driverName || trip.driverName;
        trip.driverPhone = driverPhone || v.driverPhone || trip.driverPhone;
      }
    } else if (vehicleNo) {
      trip.vehicleNo = String(vehicleNo).trim().toUpperCase();
    }

    if (location !== undefined) {
      trip.location = String(location).trim();
      trip.currentStop = String(location).trim() || trip.currentStop;
    }
    if (routeName !== undefined) trip.routeName = String(routeName).trim();
    if (driverName !== undefined) trip.driverName = String(driverName).trim();
    if (driverPhone !== undefined) trip.driverPhone = String(driverPhone).trim();
    if (direction && ['MORNING_PICKUP', 'EVENING_DROP', 'SPECIAL_TRIP'].includes(direction)) trip.direction = direction;
    if (date !== undefined) trip.date = String(date).trim();
    if (departureTime !== undefined) trip.departureTime = String(departureTime).trim();
    if (arrivalTime !== undefined) trip.arrivalTime = String(arrivalTime).trim();
    if (status && ['SCHEDULED', 'NOT_STARTED', 'BOARDING', 'IN_TRANSIT', 'DELAYED', 'COMPLETED', 'CANCELLED'].includes(status)) {
      trip.status = status;
      if (status === 'COMPLETED') trip.completedAt = new Date();
    }
    if (notes !== undefined) trip.notes = String(notes).trim();

    await trip.save();
    emitRealtimeEvent({
      event: 'transport_updated',
      roles: ['TRANSPORT_MANAGER', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'STUDENT', 'PARENT'],
      data: { action: 'TRIP_UPDATED', tripId: trip._id },
    });

    res.status(200).json({ success: true, message: 'Scheduled trip updated.', data: trip, trip });
  } catch (err) {
    next(err);
  }
};

exports.deleteTrip = async (req, res, next) => {
  try {
    const trip = await TransportTrip.findByIdAndDelete(req.params.id);
    if (!trip) return res.status(404).json({ success: false, message: 'Trip not found.' });
    emitRealtimeEvent({
      event: 'transport_updated',
      roles: ['TRANSPORT_MANAGER', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'STUDENT', 'PARENT'],
      data: { action: 'TRIP_DELETED', tripId: trip._id },
    });
    res.status(200).json({ success: true, message: 'Scheduled trip removed.' });
  } catch (err) {
    next(err);
  }
};

exports.startTrip = async (req, res, next) => {
  try {
    const { routeId, routeName, vehicleId, vehicleNo, driverName, direction = 'MORNING_PICKUP', currentStop, notes } = req.body;
    let resolvedRouteName = String(routeName || '').trim();
    let resolvedVehicleNo = String(vehicleNo || '').trim().toUpperCase();
    let resolvedDriver = String(driverName || '').trim();

    if (routeId) {
      const routeDoc = await TransportRoute.findById(routeId);
      if (!routeDoc) return res.status(404).json({ success: false, message: 'Selected route not found.' });
      resolvedRouteName = routeDoc.routeName;
      resolvedVehicleNo = resolvedVehicleNo || routeDoc.vehicleNo;
      resolvedDriver = resolvedDriver || routeDoc.driver;
    }

    if (vehicleId) {
      const vehicleDoc = await TransportVehicle.findById(vehicleId);
      if (vehicleDoc) {
        resolvedVehicleNo = resolvedVehicleNo || vehicleDoc.registrationNo;
        resolvedDriver = resolvedDriver || vehicleDoc.driverName;
        vehicleDoc.status = 'EN_ROUTE';
        vehicleDoc.location = currentStop || resolvedRouteName || 'On Route';
        await vehicleDoc.save();
      }
    }

    if (!resolvedRouteName || !resolvedVehicleNo) {
      return res.status(400).json({ success: false, message: 'Route name and vehicle registration number are required to start a trip.' });
    }

    const todayStr = new Date().toISOString().split('T')[0];
    const trip = await TransportTrip.create({
      routeId: routeId || null,
      routeName: resolvedRouteName,
      vehicleId: vehicleId || null,
      vehicleNo: resolvedVehicleNo,
      driverName: resolvedDriver,
      direction: ['MORNING_PICKUP', 'EVENING_DROP'].includes(direction) ? direction : 'MORNING_PICKUP',
      date: todayStr,
      status: 'BOARDING',
      currentStop: String(currentStop || 'Starting Point').trim(),
      notes: String(notes || '').trim(),
      startedBy: req.user?.name || 'Transport Manager',
    });

    const commuters = await Student.find({
      studentType: 'Day Scholar',
      $or: [
        { busRoute: { $regex: new RegExp(resolvedRouteName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') } },
        { busNumber: resolvedVehicleNo },
      ],
    }).select('email parentEmail');

    const notifyEmails = commuters.flatMap((c) => [c.email, c.parentEmail]).filter(Boolean);

    emitRealtimeEvent({
      event: 'transport_updated',
      roles: ['TRANSPORT_MANAGER', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'STUDENT', 'PARENT'],
      emails: notifyEmails,
      data: { action: 'TRIP_STARTED', tripId: trip._id, routeName: trip.routeName, status: trip.status },
    });

    res.status(201).json({ success: true, message: `Live trip started for ${trip.routeName}.`, data: trip, trip });
  } catch (err) {
    next(err);
  }
};

exports.updateTripCheckpoint = async (req, res, next) => {
  try {
    const { status, currentStop, delayReason, notes } = req.body;
    const trip = await TransportTrip.findById(req.params.id);
    if (!trip) return res.status(404).json({ success: false, message: 'Trip not found.' });

    if (status && ['NOT_STARTED', 'BOARDING', 'IN_TRANSIT', 'DELAYED', 'COMPLETED'].includes(status)) {
      trip.status = status;
      if (status === 'COMPLETED') trip.completedAt = new Date();
    }
    if (currentStop !== undefined) trip.currentStop = String(currentStop).trim();
    if (delayReason !== undefined) trip.delayReason = String(delayReason).trim();
    if (notes !== undefined) trip.notes = String(notes).trim();

    await trip.save();

    if (trip.vehicleId) {
      await TransportVehicle.findByIdAndUpdate(trip.vehicleId, {
        status: trip.status === 'COMPLETED' ? 'IDLE_CAMPUS' : 'EN_ROUTE',
        location: trip.currentStop || 'On Route',
      }).catch(() => {});
    }

    const commuters = await Student.find({
      studentType: 'Day Scholar',
      $or: [
        { busRoute: { $regex: new RegExp(trip.routeName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') } },
        { busNumber: trip.vehicleNo },
      ],
    }).select('email parentEmail');

    emitRealtimeEvent({
      event: 'transport_updated',
      roles: ['TRANSPORT_MANAGER', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'STUDENT', 'PARENT'],
      emails: commuters.flatMap((c) => [c.email, c.parentEmail]).filter(Boolean),
      data: {
        action: 'TRIP_CHECKPOINT',
        tripId: trip._id,
        status: trip.status,
        currentStop: trip.currentStop,
      },
    });

    res.status(200).json({ success: true, message: `Trip updated: ${trip.status} (${trip.currentStop})`, data: trip, trip });
  } catch (err) {
    next(err);
  }
};

exports.recordStudentBoarding = async (req, res, next) => {
  try {
    const { studentId, action = 'BOARDED' } = req.body;
    const trip = await TransportTrip.findById(req.params.id);
    if (!trip) return res.status(404).json({ success: false, message: 'Trip not found.' });

    const student = await Student.findById(studentId);
    if (!student) return res.status(404).json({ success: false, message: 'Student not found in this institution.' });

    const existingIdx = trip.boardedStudents.findIndex((b) => String(b.studentId) === String(student._id));
    if (action === 'DROPPED' && existingIdx >= 0) {
      trip.boardedStudents[existingIdx].status = 'DROPPED';
      trip.boardedStudents[existingIdx].droppedAt = new Date();
    } else if (existingIdx >= 0) {
      trip.boardedStudents[existingIdx].status = 'BOARDED';
      trip.boardedStudents[existingIdx].boardedAt = new Date();
    } else {
      trip.boardedStudents.push({
        studentId: student._id,
        studentName: student.name,
        rollNo: student.rollNo || '',
        busStop: student.busStop || trip.currentStop || '',
        status: action === 'DROPPED' ? 'DROPPED' : 'BOARDED',
        boardedAt: new Date(),
        ...(action === 'DROPPED' ? { droppedAt: new Date() } : {}),
      });
    }

    await trip.save();

    emitRealtimeEvent({
      event: 'transport_updated',
      roles: ['TRANSPORT_MANAGER', 'INSTITUTION_ADMIN', 'PRINCIPAL'],
      emails: [student.email, student.parentEmail].filter(Boolean),
      data: {
        action: action === 'DROPPED' ? 'STUDENT_DROPPED' : 'STUDENT_BOARDED',
        tripId: trip._id,
        studentId: student._id,
        studentName: student.name,
      },
    });

    res.status(200).json({ success: true, message: `${student.name} marked ${action.toLowerCase()}.`, data: trip, trip });
  } catch (err) {
    next(err);
  }
};

exports.getMaintenanceLogs = async (req, res, next) => {
  try {
    const logs = await VehicleMaintenanceLog.find().sort({ serviceDate: -1, createdAt: -1 }).limit(50);
    const totalCost = logs.reduce((acc, item) => acc + (Number(item.cost) || 0), 0);
    res.status(200).json({ success: true, count: logs.length, totalCost, logs, data: logs });
  } catch (err) {
    next(err);
  }
};

exports.createMaintenanceLog = async (req, res, next) => {
  try {
    const { vehicleId, registrationNo, logType, cost, odometerKm, fuelLiters, serviceDate, nextDueDate, notes } = req.body;
    let reg = String(registrationNo || '').trim().toUpperCase();
    let vCode = '';

    if (vehicleId) {
      const v = await TransportVehicle.findById(vehicleId);
      if (v) {
        reg = reg || v.registrationNo;
        vCode = v.vehicleCode || '';
        if (logType === 'REPAIR' || logType === 'SERVICE') {
          v.status = 'MAINTENANCE';
          await v.save();
        }
      }
    }

    if (!reg || !logType || cost === undefined) {
      return res.status(400).json({ success: false, message: 'Vehicle registration, log type, and cost are required.' });
    }

    const log = await VehicleMaintenanceLog.create({
      vehicleId: vehicleId || null,
      vehicleCode: vCode,
      registrationNo: reg,
      logType,
      cost: Number(cost) || 0,
      odometerKm: Number(odometerKm) || 0,
      fuelLiters: Number(fuelLiters) || 0,
      serviceDate: serviceDate || new Date().toISOString().split('T')[0],
      nextDueDate: nextDueDate || '',
      notes: String(notes || '').trim(),
      loggedBy: req.user?.name || 'Transport Manager',
    });

    emitRealtimeEvent({
      event: 'transport_updated',
      roles: ['TRANSPORT_MANAGER', 'INSTITUTION_ADMIN', 'ACCOUNTANT'],
      data: { action: 'MAINTENANCE_LOGGED', logId: log._id },
    });

    res.status(201).json({ success: true, message: `${logType} entry recorded.`, data: log, log });
  } catch (err) {
    next(err);
  }
};

exports.deleteMaintenanceLog = async (req, res, next) => {
  try {
    const log = await VehicleMaintenanceLog.findByIdAndDelete(req.params.id);
    if (!log) return res.status(404).json({ success: false, message: 'Maintenance log not found.' });
    emitRealtimeEvent({
      event: 'transport_updated',
      roles: ['TRANSPORT_MANAGER', 'INSTITUTION_ADMIN', 'ACCOUNTANT'],
      data: { action: 'MAINTENANCE_DELETED', logId: log._id },
    });
    res.status(200).json({ success: true, message: 'Fleet cost entry removed.' });
  } catch (err) {
    next(err);
  }
};
