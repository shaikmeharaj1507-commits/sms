const express = require('express');
const router = express.Router();
const transportController = require('../controllers/transportController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { requireFeature } = require('../middleware/featureMiddleware');

const TRANSPORT_STAFF = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'TRANSPORT_MANAGER'];

router.use(protect, requireFeature('TRANSPORT'));

router.get('/dashboard', transportController.getTransportDashboard);
router.get('/routes', transportController.getRoutes);
router.post('/routes', authorize(...TRANSPORT_STAFF), transportController.createRoute);
router.delete('/routes/:id', authorize(...TRANSPORT_STAFF), transportController.deleteRoute);

router.get('/vehicles', transportController.getVehicles);
router.post('/vehicles', authorize(...TRANSPORT_STAFF), transportController.createVehicle);
router.put('/vehicles/:id', authorize(...TRANSPORT_STAFF), transportController.updateVehicle);
router.delete('/vehicles/:id', authorize(...TRANSPORT_STAFF), transportController.deleteVehicle);

router.get('/trips', transportController.getTrips);
router.get('/my-trip', transportController.getMyTrip);
router.post('/trips/schedule', authorize(...TRANSPORT_STAFF), transportController.scheduleTrip);
router.put('/trips/:id', authorize(...TRANSPORT_STAFF), transportController.updateScheduledTrip);
router.delete('/trips/:id', authorize(...TRANSPORT_STAFF), transportController.deleteTrip);
router.post('/trips/start', authorize(...TRANSPORT_STAFF), transportController.startTrip);
router.patch('/trips/:id/checkpoint', authorize(...TRANSPORT_STAFF), transportController.updateTripCheckpoint);
router.post('/trips/:id/boarding', authorize(...TRANSPORT_STAFF), transportController.recordStudentBoarding);

router.get('/maintenance', authorize(...TRANSPORT_STAFF, 'ACCOUNTANT'), transportController.getMaintenanceLogs);
router.post('/maintenance', authorize(...TRANSPORT_STAFF), transportController.createMaintenanceLog);
router.delete('/maintenance/:id', authorize(...TRANSPORT_STAFF), transportController.deleteMaintenanceLog);

module.exports = router;
