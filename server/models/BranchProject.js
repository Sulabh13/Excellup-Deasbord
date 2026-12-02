const mongoose = require('mongoose');

const FINANCE_BRANCHES = [
  'Coaching',
  'Online Learning',
  'Guest Lecture',
  'Client Project',
  'Video Media',
  'Others',
];

const BranchProjectSchema = new mongoose.Schema(
  {
    branch: {
      type: String,
      enum: FINANCE_BRANCHES,
      required: [true, 'Branch is required'],
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Project / Engagement title is required'],
      trim: true,
    },
    partyName: {
      type: String,
      trim: true,
      default: '',
    },
    contactInfo: {
      type: String,
      trim: true,
      default: '',
    },
    agreedAmount: {
      type: Number,
      required: [true, 'Agreed amount is required'],
      min: 0,
    },
    receivedAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    pendingAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    projectDate: {
      type: Date,
      default: Date.now,
    },
    dueDate: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ['Pending', 'Partially Paid', 'Paid', 'Cancelled'],
      default: 'Pending',
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

BranchProjectSchema.index({ branch: 1, createdAt: -1 });

module.exports = mongoose.model('BranchProject', BranchProjectSchema);
module.exports.FINANCE_BRANCHES = FINANCE_BRANCHES;
