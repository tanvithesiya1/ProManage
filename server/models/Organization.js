const mongoose = require('mongoose');

const salaryRulesSchema = new mongoose.Schema({
  configured: { type: Boolean, default: false },
  onTimeBonus:        { enabled: { type: Boolean, default: true  }, amount: { type: Number, default: 200  } },
  highPriorityBonus:  { enabled: { type: Boolean, default: true  }, amount: { type: Number, default: 500  } },
  lateCompletionFine: { enabled: { type: Boolean, default: true  }, perDay:  { type: Number, default: 20   } },
  overdueIncompleteFine: { enabled: { type: Boolean, default: true  }, perDay: { type: Number, default: 20 }, flat: { type: Number, default: 100 } },
  unpaidLeaveDeduction:  { enabled: { type: Boolean, default: true  } },
  lateLeaveRequestFine:  { enabled: { type: Boolean, default: true  }, amount: { type: Number, default: 100 } }
}, { _id: false });

const organizationSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Organization name is required'],
    unique: true,
    trim: true,
    maxlength: [100, 'Organization name cannot exceed 100 characters']
  },
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Organization owner is required']
  },
  salaryRules: { type: salaryRulesSchema, default: () => ({}) }
}, {
  timestamps: true
});

module.exports = mongoose.model('Organization', organizationSchema);
