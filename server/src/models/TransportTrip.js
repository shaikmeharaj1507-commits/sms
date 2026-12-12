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
    routeName: { type: String, required: true, trim: true },
    vehicleId: { type: mongoose.Schema.Types.ObjectId, ref: 'TransportVehicle', default: null },
    vehicleNo: { type: String, required: true, trim: true },
    driverName: { type: String, default: '', trim: true },
    direction: {
      type: String,
      enum: ['MORNING_PICKUP', 'EVENING_DROP'],
      default: 'MORNING_PICKUP',
    },
    date: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ['NOT_STARTED', 'BOARDING', 'IN_TRANSIT', 'DELAYED', 'COMPLETED'],
      default: 'BOARDING',
    },
    currentStop: { type: String, default: 'Campus Gate', trim: true },
    delayReason: { type: String, default: '', trim: true },
    notes: { type: String, default: '', trim: true },
    boardedStudents: { type: [boardedEntrySchema], default: [] },
    startedAt: { type: Date, default: Date.now },
    completedAt: { type: Date, default: null },
    startedBy: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

transportTripSchema.index({ institutionId: 1, date: -1, status: 1 });

module.exports = mongoose.model('TransportTrip', transportTripSchema);
