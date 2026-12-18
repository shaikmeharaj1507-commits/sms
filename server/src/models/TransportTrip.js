const mongoose = require('mongoose');

const boardedEntrySchema = new mongoose.Schema(
  {
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    studentName: { type: String, required: true, trim: true },
    rollNo: { type: String, default: '', trim: true },
    busStop: { type: String, default: '', trim: true },
    boardedAt: { type: Date, default: Date.now },
    droppedAt: { type: Date, default: null },
    status: { type: String, enum: ['BOARDED', 'DROPPED'], default: 'BOARDED' },
  },
  { _id: false }
);

const transportTripSchema = new mongoose.Schema(
  {
    routeId: { type: mongoose.Schema.Types.ObjectId, ref: 'TransportRoute', default: null },
    routeName: { type: String, default: '', trim: true },
    location: { type: String, default: '', trim: true },
    busCount: { type: Number, default: 1, min: 1 },
    assignedBuses: {
      type: [
        new mongoose.Schema(
          {
            vehicleId: { type: mongoose.Schema.Types.ObjectId, ref: 'TransportVehicle', default: null },
            vehicleCode: { type: String, default: '', trim: true },
            vehicleNo: { type: String, required: true, trim: true },
            driverName: { type: String, default: '', trim: true },
            driverPhone: { type: String, default: '', trim: true },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    vehicleId: { type: mongoose.Schema.Types.ObjectId, ref: 'TransportVehicle', default: null },
    vehicleCode: { type: String, default: '', trim: true },
    vehicleNo: { type: String, required: true, trim: true },
    driverName: { type: String, default: '', trim: true },
    driverPhone: { type: String, default: '', trim: true },
    capacity: { type: Number, default: 40 },
    direction: {
      type: String,
      enum: ['MORNING_PICKUP', 'EVENING_DROP', 'SPECIAL_TRIP'],
      default: 'MORNING_PICKUP',
    },
    date: { type: String, required: true, trim: true },
    departureTime: { type: String, default: '07:30 AM', trim: true },
    arrivalTime: { type: String, default: '', trim: true },
    status: {
      type: String,
      enum: ['SCHEDULED', 'NOT_STARTED', 'BOARDING', 'IN_TRANSIT', 'DELAYED', 'COMPLETED', 'CANCELLED'],
      default: 'SCHEDULED',
    },
    currentStop: { type: String, default: 'Campus Gate', trim: true },
    delayReason: { type: String, default: '', trim: true },
    notes: { type: String, default: '', trim: true },
    boardedStudents: { type: [boardedEntrySchema], default: [] },
    startedAt: { type: Date, default: Date.now },
    completedAt: { type: Date, default: null },
    startedBy: { type: String, default: '', trim: true },
    institutionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Institution',
      index: true,
      default: null,
    },
  },
  { timestamps: true }
);

transportTripSchema.index({ institutionId: 1, date: -1, status: 1 });

module.exports = mongoose.model('TransportTrip', transportTripSchema);
