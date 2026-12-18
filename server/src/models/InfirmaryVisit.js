const mongoose = require('mongoose');

const medicalDocumentSchema = new mongoose.Schema(
  {
    fileName: { type: String, default: '', trim: true },
    mimeType: { type: String, default: '', trim: true },
    fileSize: { type: Number, default: 0 },
    dataUrl: { type: String, default: '' },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const infirmaryVisitSchema = new mongoose.Schema(
  {
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', default: null, index: true },

    // Student & Incident Details
    studentName: { type: String, required: true, trim: true },
    classSection: { type: String, default: '', trim: true },
    rollNumber: { type: String, default: '', trim: true },
    incidentDateTime: { type: Date, default: Date.now },
    locationOnCampus: {
      type: String,
      enum: ['Playground', 'Classroom', 'Lab', 'Cafeteria', 'School Bus', 'Washroom'],
      default: 'Classroom',
    },
    reportedBy: { type: String, default: '', trim: true },

    // Issue Classification
    incidentCategory: {
      type: String,
      enum: ['Physical Injury', 'Sudden Illness', 'Allergic Reaction / Pre-existing Condition'],
      default: 'Sudden Illness',
    },
    specificCondition: {
      type: String,
      enum: [
        'Cut',
        'Bruise',
        'Sprain',
        'Fracture',
        'Head Bump',
        'Fever',
        'Stomach Ache',
        'Headache',
        'Dizziness',
        'Vomiting',
        'Asthma',
        'Nosebleed',
      ],
      default: 'Fever',
    },
    severityLevel: {
      type: String,
      enum: ['Minor', 'Moderate', 'Severe / Emergency'],
      default: 'Minor',
    },
    incidentDescription: { type: String, default: '', trim: true },

    // Medical Action & Status
    firstAidProvided: { type: [String], default: [] },
    medicationGiven: { type: String, default: '', trim: true },
    currentStatus: {
      type: String,
      enum: ['Returned to Class', 'Resting in Infirmary', 'Sent Home with Parents', 'Hospitalized'],
      default: 'Resting in Infirmary',
    },
    medicalDocument: { type: medicalDocumentSchema, default: null },

    // Parent Communication
    parentContacted: {
      type: String,
      enum: ['Yes', 'No'],
      default: 'No',
    },
    timeOfCall: { type: String, default: '', trim: true },
    spokenTo: {
      type: String,
      enum: ['', 'Mother', 'Father', 'Guardian'],
      default: '',
    },
    parentAcknowledgment: {
      type: String,
      enum: ['Pending', 'Verified'],
      default: 'Pending',
    },
    parentAcknowledgedAt: { type: Date, default: null },
    parentAcknowledgedBy: { type: String, default: '', trim: true },

    // Compatibility & Tenant Metadata
    studentEmail: { type: String, default: '', lowercase: true, trim: true },
    parentEmail: { type: String, default: '', lowercase: true, trim: true },
    gradeClass: { type: String, default: '', trim: true },
    section: { type: String, default: '', trim: true },
    symptoms: { type: String, default: '', trim: true },
    temperature: { type: String, default: '', trim: true },
    treatmentGiven: { type: String, default: '', trim: true },
    disposition: {
      type: String,
      enum: ['RESTING_IN_CLINIC', 'RETURNED_TO_CLASS', 'PARENT_PICKUP_REQUIRED', 'HOSPITAL_REFERRAL'],
      default: 'RESTING_IN_CLINIC',
    },
    parentNotified: { type: Boolean, default: false },
    checkInAt: { type: Date, default: Date.now },
    checkOutAt: { type: Date, default: null },
    attendedBy: { type: String, default: '', trim: true },
    institutionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Institution',
      index: true,
      default: null,
    },
  },
  { timestamps: true }
);

infirmaryVisitSchema.index({ institutionId: 1, incidentDateTime: -1 });
infirmaryVisitSchema.index({ institutionId: 1, checkInAt: -1 });

module.exports = mongoose.model('InfirmaryVisit', infirmaryVisitSchema);
