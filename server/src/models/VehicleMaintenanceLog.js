const mongoose = require('mongoose');

const vehicleMaintenanceLogSchema = new mongoose.Schema(
  {
    vehicleId: { type: mongoose.Schema.Types.ObjectId, ref: 'TransportVehicle', default: null },
    vehicleCode: { type: String, default: '', trim: true },
    registrationNo: { type: String, required: true, trim: true },
    location: { type: String, default: '', trim: true },
    logType: {
      type: String,
      enum: ['FUEL', 'SERVICE', 'INSURANCE', 'REPAIR'],
      required: true,
    },
    cost: { type: Number, required: true, min: 0 },
    odometerKm: { type: Number, default: 0, min: 0 },
    fuelLiters: { type: Number, default: 0, min: 0 },
    serviceDate: { type: String, required: true, trim: true },
    nextDueDate: { type: String, default: '', trim: true },
    notes: { type: String, default: '', trim: true },
    loggedBy: { type: String, default: '', trim: true },
    institutionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Institution',
      index: true,
      default: null,
    },
  },
  { timestamps: true }
);

vehicleMaintenanceLogSchema.index({ institutionId: 1, serviceDate: -1 });

module.exports = mongoose.model('VehicleMaintenanceLog', vehicleMaintenanceLogSchema);
