const mongoose = require('mongoose');

const transportVehicleSchema = new mongoose.Schema({
  vehicleCode: {
    type: String,
    required: true,
    trim: true,
  },
  registrationNo: {
    type: String,
    required: true,
    trim: true,
  },
  model: {
    type: String,
    default: 'Campus Bus',
  },
  driverName: {
    type: String,
    required: true,
  },
  driverPhone: {
    type: String,
    required: true,
  },
  routeName: {
    type: String,
    default: 'Unassigned',
  },
  currentSpeed: {
    type: String,
    default: '0 km/h',
  },
  location: {
    type: String,
    default: 'Campus Depot',
  },
  fuelLevel: {
    type: String,
    default: '100%',
  },
  status: {
    type: String,
    enum: ['EN_ROUTE', 'IDLE_CAMPUS', 'MAINTENANCE'],
    default: 'IDLE_CAMPUS',
  },
  lastService: {
    type: String,
    default: () => new Date().toISOString().split('T')[0],
  },
    institutionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Institution',
      index: true,
      default: null,
    },
}, { timestamps: true });

transportVehicleSchema.index({ institutionId: 1, vehicleCode: 1 }, { unique: true });

module.exports = mongoose.model('TransportVehicle', transportVehicleSchema);
