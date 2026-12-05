const mongoose = require('mongoose');

const leaveHistorySchema = new mongoose.Schema({
  action: {
    type: String,
    enum: ['submitted', 'approved', 'rejected', 'cancelled', 'expired', 'cancellation_requested', 'cancellation_rejected'],
    required: true
  },
  by: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  date: {
    type: Date,
    default: Date.now
  },
  note: {
    type: String,
    trim: true,
    maxlength: 500,
    default: ''
  }
}, { _id: false });

const leaveSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  organizationId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Organization',
    required: true,
    index: true
  },
  fromDate: {
    type: Date,
    required: true
  },
  toDate: {
    type: Date,
    required: true
  },
  isHalfDay: {
    type: Boolean,
    default: false
  },
  type: {
    type: String,
    enum: ['casual', 'sick', 'unpaid'],
    required: true
  },
  reason: {
    type: String,
    trim: true,
    maxlength: 500,
    default: ''
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected', 'cancelled', 'expired'],
    default: 'pending',
    index: true
  },
  approvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  cancellationRequested: {
    type: Boolean,
    default: false
  },
  cancellationReason: {
    type: String,
    trim: true,
    maxlength: 500,
    default: ''
  },
  cancellationRequestedAt: {
    type: Date,
    default: null
  },
  cancellationStatus: {
    type: String,
    enum: ['none', 'pending', 'approved', 'rejected'],
    default: 'none'
  },
  cancellationActionBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  cancellationActionAt: {
    type: Date,
    default: null
  },
  isLate: {
    type: Boolean,
    default: false
  },
  penaltyApplied: {
    type: Boolean,
    default: false
  },
  unpaidDeduction: {
    type: Number,
    default: 0
  },
  history: {
    type: [leaveHistorySchema],
    default: []
  }
}, {
  timestamps: true
});

leaveSchema.index({ organizationId: 1, status: 1, fromDate: 1, toDate: 1 });

module.exports = mongoose.model('Leave', leaveSchema);
