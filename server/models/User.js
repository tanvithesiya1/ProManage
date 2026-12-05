const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const constants = require('../config/constants');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
    maxlength: [50, 'Name cannot exceed 50 characters']
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    match: [/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i, 'Invalid email address']
  },
  mobile: {
    type: String,
    required: [true, 'Mobile number is required'],
    unique: true,
    match: [/^\+91\d{10}$/, 'Mobile number must be +91 followed by 10 digits']
  },
  avatar: {
    type: String,
    default: ''
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [constants.PASSWORD_MIN_LENGTH, constants.PASSWORD_ERROR_MESSAGE],
    select: false
  },
  loginAttempts: {
    type: Number,
    default: 0
  },
  lockUntil: {
    type: Date,
    default: null
  },
  mode: {
    type: String,
    enum: ['personal', 'organization'],
    required: [true, 'Mode is required']
  },
  role: {
    type: String,
    enum: ['personal', 'boss', 'manager', 'employee', 'admin'],
    required: [true, 'Role is required']
  },
  organizationId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Organization',
    default: null
  },
  managerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  isActive: {
    type: Boolean,
    default: true
  },
  isVerified: {
    type: Boolean,
    default: false
  },
  passwordChangedAt: {
    type: Date,
    default: null
  },
  tokenVersion: {
    type: Number,
    default: 0
  },
  jobTitle: {
    type: String,
    trim: true,
    default: ''
  },
  casualLeaves: {
    type: Number,
    default: 12,
    min: 0
  },
  sickLeaves: {
    type: Number,
    default: 12,
    min: 0
  },
  leaveBalance: {
    casual: {
      type: Number,
      default: 12,
      min: 0
    },
    sick: {
      type: Number,
      default: 12,
      min: 0
    },
    unpaid: {
      type: Number,
      default: 0,
      min: 0
    }
  },
  salary: {
    base: { type: Number, default: 0 },
    bonus: { type: Number, default: 0 }
  }
}, {
  timestamps: true
});

userSchema.pre('save', async function(next) {
  const casualBalance = Number(
    this.leaveBalance?.casual ??
    this.casualLeaves ??
    12
  );
  const sickBalance = Number(
    this.leaveBalance?.sick ??
    this.sickLeaves ??
    12
  );
  const unpaidBalance = Number(this.leaveBalance?.unpaid ?? 0);

  this.casualLeaves = Math.max(casualBalance, 0);
  this.sickLeaves = Math.max(sickBalance, 0);
  this.leaveBalance = {
    casual: this.casualLeaves,
    sick: this.sickLeaves,
    unpaid: Math.max(unpaidBalance, 0)
  };

  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  this.passwordChangedAt = new Date(Date.now() - 1000);
  this.tokenVersion += 1;
  next();
});

userSchema.methods.comparePassword = async function(candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.isLocked = function() {
  return !!(this.lockUntil && this.lockUntil > Date.now());
};

userSchema.methods.incrementLoginAttempts = async function() {
  if (this.lockUntil && this.lockUntil < Date.now()) {
    return this.updateOne({
      $set: { loginAttempts: 1 },
      $unset: { lockUntil: 1 }
    });
  }
  
  const updates = { $inc: { loginAttempts: 1 } };
  const needsLock = this.loginAttempts + 1 >= constants.MAX_LOGIN_ATTEMPTS;
  
  if (needsLock) {
    updates.$set = { lockUntil: Date.now() + constants.ACCOUNT_LOCK_DURATION_MINUTES * 60 * 1000 };
  }
  
  return this.updateOne(updates);
};

userSchema.methods.resetLoginAttempts = function() {
  return this.updateOne({
    $set: { loginAttempts: 0 },
    $unset: { lockUntil: 1 }
  });
};

module.exports = mongoose.model('User', userSchema);
