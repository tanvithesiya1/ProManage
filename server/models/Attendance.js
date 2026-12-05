const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema({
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
  dateKey: {
    type: String,
    required: true,
    index: true
  },
  firstLoginAt: {
    type: Date,
    required: true
  },
  lastLoginAt: {
    type: Date,
    required: true
  },
  loginCount: {
    type: Number,
    default: 1
  },
  status: {
    type: String,
    enum: ['present', 'leave'],
    default: 'present'
  },
  leaveType: {
    type: String,
    enum: ['casual', 'sick', 'unpaid', ''],
    default: ''
  },
  leaveId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Leave',
    default: null
  }
}, {
  timestamps: true
});

attendanceSchema.index({ userId: 1, dateKey: 1 }, { unique: true });

module.exports = mongoose.model('Attendance', attendanceSchema);
