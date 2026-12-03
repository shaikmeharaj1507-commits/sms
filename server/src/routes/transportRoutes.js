const express = require('express');
const router = express.Router();
const transportController = require('../controllers/transportController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.get('/dashboard', transportController.getTransportDashboard);
router.get('/routes', transportController.getRoutes);
router.post('/routes', protect, authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'TRANSPORT_MANAGER'), transportController.createRoute);
router.delete('/routes/:id', protect, authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'TRANSPORT_MANAGER'), transportController.deleteRoute);

router.get('/vehicles', transportController.getVehicles);
router.post('/vehicles', protect, authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'TRANSPORT_MANAGER'), transportController.createVehicle);
router.put('/vehicles/:id', protect, authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'TRANSPORT_MANAGER'), transportController.updateVehicle);
router.delete('/vehicles/:id', protect, authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'TRANSPORT_MANAGER'), transportController.deleteVehicle);

module.exports = router;
