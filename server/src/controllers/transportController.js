const TransportRoute = require('../models/TransportRoute');
const TransportVehicle = require('../models/TransportVehicle');
const Student = require('../models/Student');
const { logAudit } = require('../utils/auditLogger');

exports.getTransportDashboard = async (req, res, next) => {
  try {
    const [routes, vehicles, dayScholars] = await Promise.all([
      TransportRoute.find(),
      TransportVehicle.find(),
      Student.find({ studentType: 'Day Scholar' }),
    ]);

    const inTransit = vehicles.filter((v) => v.status === 'EN_ROUTE').length;
    const maintenance = vehicles.filter((v) => v.status === 'MAINTENANCE').length;

    res.status(200).json({
      success: true,
      data: {
        activeRoutesCount: routes.length,
        totalVehiclesCount: vehicles.length,
        inTransitCount: inTransit,
        maintenanceCount: maintenance,
        allocatedStudentsCount: dayScholars.length,
        routes,
        vehicles,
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
      Student.find({ studentType: 'Day Scholar' }).select('name rollNo gradeClass section busRoute busStop address'),
    ]);

    const enrichedRoutes = routes.map((r) => {
      const commuters = dayScholars.filter(
        (s) =>
          (s.busRoute || '').toLowerCase().trim() === r.routeName.toLowerCase().trim() ||
          (s.busRoute && r.routeName.toLowerCase().includes(s.busRoute.toLowerCase().trim()))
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
      actor: req.user?.name || 'Admin',
      actorEmail: req.user?.email,
      actorRole: req.user?.role,
      action: 'CREATE_TRANSPORT_ROUTE',
      resource: `${route.routeName} (${route.vehicleNo})`,
      req,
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

    res.status(201).json({ success: true, message: `Vehicle ${vehicleCode} registered successfully!`, data: vehicle });
  } catch (err) {
    next(err);
  }
};

exports.updateVehicle = async (req, res, next) => {
  try {
    const vehicle = await TransportVehicle.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!vehicle) return res.status(404).json({ success: false, message: 'Vehicle not found.' });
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
