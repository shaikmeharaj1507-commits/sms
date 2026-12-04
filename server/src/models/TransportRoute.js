const mongoose = require('mongoose');

const transportRouteSchema = new mongoose.Schema({
  routeName: {
    type: String,
    required: true,
    trim: true,
  },
  vehicleNo: {
    type: String,
    required: true,
    trim: true,
  },
  driver: {
    type: String,
    required: true,
    trim: true,
  },
  phone: {
    type: String,
    required: true,
    trim: true,
  },
  morningPickup: {
    type: String,
    default: '07:30 AM',
  },
  eveningDrop: {
    type: String,
    default: '03:45 PM',
  },
  stops: {
    type: String,
    default: '',
  },
  capacity: {
    type: Number,
    default: 40,
  },
  status: {
    type: String,
    enum: ['ACTIVE', 'INACTIVE'],
    default: 'ACTIVE',
  },
    institutionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Institution',
      index: true,
      default: null,
    },
}, { timestamps: true });

transportRouteSchema.index({ institutionId: 1, routeName: 1 }, { unique: true });

module.exports = mongoose.model('TransportRoute', transportRouteSchema);
