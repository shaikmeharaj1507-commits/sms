const express = require('express');
const router = express.Router();
const transportController = require('../controllers/transportController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { requireFeature } = require('../middleware/featureMiddleware');
router.use(protect, requireFeature('TRANSPORT'));

router.get('/dashboard', transportController.getTransportDashboard);
router.get('/routes', transportController.getRoutes);
router.post('/routes', authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'), transportController.createRoute);
router.delete('/routes/:id', authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'), transportController.deleteRoute);

router.get('/vehicles', transportController.getVehicles);
router.post('/vehicles', authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'), transportController.createVehicle);
router.put('/vehicles/:id', authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'), transportController.updateVehicle);
router.delete('/vehicles/:id', authorize('SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'), transportController.deleteVehicle);

module.exports = router;
