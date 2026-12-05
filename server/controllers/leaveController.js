const mongoose = require('mongoose');
const Leave = require('../models/Leave');
const User = require('../models/User');
const Attendance = require('../models/Attendance');
const { enumerateLeaveDates, getLeaveDayCount, normalizeDateOnly, syncApprovedLeaveAttendance } = require('../utils/leave');

const MAX_LEAVE_DAYS_PER_REQUEST = 30;
const MIN_NOTICE_DAYS = 2;
const LATE_LEAVE_PENALTY = require('../config/constants').LATE_LEAVE_PENALTY;
const WORKING_DAYS_PER_MONTH = require('../config/constants').WORKING_DAYS_PER_MONTH;

const canManageLeave = (viewer, targetUser) => {
  if (!viewer?.organizationId || !targetUser?.organizationId) return false;
  if (String(viewer.organizationId) !== String(targetUser.organizationId)) return false;
  if (viewer.role === 'boss') return true;
  if (viewer.role === 'manager') {
    return targetUser.role === 'employee' && String(targetUser.managerId) === String(viewer._id);
  }
  return false;
};

const getUserLeaveBalance = (user) => ({
  casual: Number(user?.leaveBalance?.casual ?? user?.casualLeaves ?? 12),
  sick: Number(user?.leaveBalance?.sick ?? user?.sickLeaves ?? 12),
  unpaid: Number(user?.leaveBalance?.unpaid ?? 0)
});

const applyLeaveBalance = (user, nextBalance) => {
  const normalized = {
    casual: Math.max(Number(nextBalance?.casual ?? 0), 0),
    sick: Math.max(Number(nextBalance?.sick ?? 0), 0),
    unpaid: Math.max(Number(nextBalance?.unpaid ?? 0), 0)
  };

  user.leaveBalance = normalized;
  user.casualLeaves = normalized.casual;
  user.sickLeaves = normalized.sick;

  return normalized;
};

const getLeaveBalanceSnapshot = (user) => {
  const balance = getUserLeaveBalance(user);
  return {
    casual: balance.casual,
    sick: balance.sick,
    unpaid: balance.unpaid
  };
};

const getCancellationStatus = (leave) => {
  const hasCancellationRequest = Boolean(
    leave.cancellationRequested ||
    leave.cancellationRequestedAt ||
    leave.cancellationReason?.trim()
  );

  if (!hasCancellationRequest) return 'none';
  if (['pending', 'approved', 'rejected'].includes(leave.cancellationStatus)) {
    return leave.cancellationStatus;
  }

  return 'pending';
};

const appendHistory = (leave, action, by = null, note = '') => {
  leave.history = Array.isArray(leave.history) ? leave.history : [];
  leave.history.push({
    action,
    by,
    date: new Date(),
    note: note?.trim?.() || ''
  });
};

const formatLeaveResponse = (leave) => ({
  ...leave,
  dayCount: getLeaveDayCount(leave.fromDate, leave.toDate, leave.isHalfDay),
  cancellationStatus: getCancellationStatus(leave),
  isLate: Boolean(leave.isLate),
  penaltyApplied: Boolean(leave.penaltyApplied)
});

const validateLeaveApplicationWindow = (start) => {
  const minimumStartDate = normalizeDateOnly(new Date());
  minimumStartDate.setDate(minimumStartDate.getDate() + MIN_NOTICE_DAYS);
  return start >= minimumStartDate;
};

const validateLeaveDates = ({ start, end, isHalfDay }) => {
  const today = normalizeDateOnly(new Date());
  if (!start || !end) return 'Invalid leave dates.';
  if (start < today) return 'Leave cannot be applied in the past.';
  if (start > end) return 'From date must be on or before to date.';

  const requestedDates = enumerateLeaveDates(start, end);
  if (!requestedDates.length) return 'Leave must include at least one day.';
  if (requestedDates.length > MAX_LEAVE_DAYS_PER_REQUEST) {
    return `A single leave request cannot exceed ${MAX_LEAVE_DAYS_PER_REQUEST} days.`;
  }
  if (isHalfDay && start.getTime() !== end.getTime()) {
    return 'Half-day leave must start and end on the same date.';
  }
  if (!validateLeaveApplicationWindow(start)) {
    return `Leave must be applied at least ${MIN_NOTICE_DAYS} days before the start date.`;
  }

  return null;
};

// Late leave: same rules but no notice-window requirement and allows today/past same-day
const validateLateLeaveDates = ({ start, end, isHalfDay }) => {
  if (!start || !end) return 'Invalid leave dates.';
  if (start > end) return 'From date must be on or before to date.';

  const requestedDates = enumerateLeaveDates(start, end);
  if (!requestedDates.length) return 'Leave must include at least one day.';
  if (requestedDates.length > MAX_LEAVE_DAYS_PER_REQUEST) {
    return `A single leave request cannot exceed ${MAX_LEAVE_DAYS_PER_REQUEST} days.`;
  }
  if (isHalfDay && start.getTime() !== end.getTime()) {
    return 'Half-day leave must start and end on the same date.';
  }

  return null;
};

const expirePendingLeaves = async (query = {}) => {
  const today = normalizeDateOnly(new Date());
  const pendingLeaves = await Leave.find({
    ...query,
    status: 'pending',
    fromDate: { $lt: today }
  });

  if (!pendingLeaves.length) return;

  await Promise.all(
    pendingLeaves.map(async (leave) => {
      leave.status = 'expired';
      appendHistory(leave, 'expired', null, 'System auto-expired this pending leave after the start date passed.');
      await leave.save();
    })
  );
};

const buildOverlapQuery = ({ userId, start, end, excludeId = null }) => ({
  ...(excludeId ? { _id: { $ne: excludeId } } : {}),
  userId,
  status: { $in: ['pending', 'approved'] },
  fromDate: { $lte: end },
  toDate: { $gte: start }
});

const populateLeaveQuery = (query) => query
  .populate('userId', 'name role jobTitle avatar managerId')
  .populate('approvedBy', 'name')
  .populate('cancellationActionBy', 'name')
  .populate('history.by', 'name');

const resolveApprovedLeaveType = (leave, targetUser, dayCount) => {
  if (!['casual', 'sick'].includes(leave.type)) {
    return { approvedType: leave.type, note: '' };
  }

  const balances = getUserLeaveBalance(targetUser);
  if (balances[leave.type] >= dayCount) {
    return { approvedType: leave.type, note: '' };
  }

  return {
    approvedType: 'unpaid',
    note: `${leave.type === 'casual' ? 'Casual' : 'Sick'} balance was insufficient, so this leave was approved as unpaid.`
  };
};

const consumeLeaveBalance = async (targetUser, leaveType, dayCount) => {
  const balances = getUserLeaveBalance(targetUser);

  if (leaveType === 'casual') {
    balances.casual = Math.max(balances.casual - dayCount, 0);
  } else if (leaveType === 'sick') {
    balances.sick = Math.max(balances.sick - dayCount, 0);
  } else {
    balances.unpaid += dayCount;
  }

  applyLeaveBalance(targetUser, balances);
  await targetUser.save();
};

const restoreLeaveBalance = async (targetUser, leaveType, dayCount) => {
  const balances = getUserLeaveBalance(targetUser);

  if (leaveType === 'casual') {
    balances.casual += dayCount;
  } else if (leaveType === 'sick') {
    balances.sick += dayCount;
  } else {
    balances.unpaid = Math.max(balances.unpaid - dayCount, 0);
  }

  applyLeaveBalance(targetUser, balances);
  await targetUser.save();
};

const buildVisibleUserQuery = async (viewer) => {
  const baseQuery = {
    organizationId: viewer.organizationId,
    isActive: true
  };

  if (viewer.role === 'manager') {
    return User.find({
      ...baseQuery,
      role: 'employee',
      managerId: viewer._id
    })
      .select('_id')
      .lean();
  }

  return User.find(baseQuery)
    .select('_id')
    .lean();
};

const applyLeave = async (req, res) => {
  try {
    if (!req.user.organizationId || !['manager', 'employee'].includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Only organization users can apply for leave.' });
    }

    await expirePendingLeaves({ userId: req.user._id });

    const { fromDate, toDate, type, reason, isHalfDay = false } = req.body;
    const start = normalizeDateOnly(fromDate);
    const end = normalizeDateOnly(toDate);

    // Detect late leave: fromDate is today, in the past, or less than 1 day ahead
    const today = normalizeDateOnly(new Date());
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const isLate = start <= today;

    // Enforce reason for late leave
    if (isLate && !reason?.trim()) {
      return res.status(400).json({ success: false, message: 'Reason is required for late leave.' });
    }

    // Skip the notice-window check for late leaves — they bypass MIN_NOTICE_DAYS
    const dateError = isLate
      ? validateLateLeaveDates({ start, end, isHalfDay: Boolean(isHalfDay) })
      : validateLeaveDates({ start, end, isHalfDay: Boolean(isHalfDay) });

    if (dateError) {
      return res.status(400).json({ success: false, message: dateError });
    }

    const overlapping = await Leave.findOne(buildOverlapQuery({ userId: req.user._id, start, end }));
    if (overlapping) {
      return res.status(400).json({ success: false, message: 'You already have a pending or approved leave in this date range.' });
    }

    const leave = await Leave.create({
      userId: req.user._id,
      organizationId: req.user.organizationId,
      fromDate: start,
      toDate: end,
      type,
      isHalfDay: Boolean(isHalfDay),
      reason: reason?.trim() || '',
      status: 'pending',
      isLate,
      penaltyApplied: false,
      history: [{
        action: 'submitted',
        by: req.user._id,
        date: new Date(),
        note: isLate ? 'Late leave request submitted.' : 'Leave request submitted.'
      }]
    });

    const populatedLeave = await populateLeaveQuery(Leave.findById(leave._id)).lean();

    res.status(201).json({
      success: true,
      leave: formatLeaveResponse(populatedLeave),
      balances: getLeaveBalanceSnapshot(req.user)
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const updateMyLeave = async (req, res) => {
  try {
    const { id } = req.params;
    const { fromDate, toDate, type, reason, isHalfDay = false } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid leave ID.' });
    }

    await expirePendingLeaves({ userId: req.user._id });

    const leave = await Leave.findOne({ _id: id, userId: req.user._id });
    if (!leave) {
      return res.status(404).json({ success: false, message: 'Leave request not found.' });
    }

    if (leave.status !== 'pending') {
      return res.status(400).json({ success: false, message: 'Only pending leave requests can be edited.' });
    }

    const start = normalizeDateOnly(fromDate);
    const end = normalizeDateOnly(toDate);
    const dateError = validateLeaveDates({ start, end, isHalfDay: Boolean(isHalfDay) });

    if (dateError) {
      return res.status(400).json({ success: false, message: dateError });
    }

    const overlapping = await Leave.findOne(
      buildOverlapQuery({ userId: req.user._id, start, end, excludeId: leave._id })
    );
    if (overlapping) {
      return res.status(400).json({ success: false, message: 'You already have a pending or approved leave in this date range.' });
    }

    leave.fromDate = start;
    leave.toDate = end;
    leave.type = type;
    leave.isHalfDay = Boolean(isHalfDay);
    leave.reason = reason?.trim() || '';
    await leave.save();

    const populatedLeave = await populateLeaveQuery(Leave.findById(leave._id)).lean();

    res.json({
      success: true,
      leave: formatLeaveResponse(populatedLeave)
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const deleteMyLeave = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid leave ID.' });
    }

    await expirePendingLeaves({ userId: req.user._id });

    const leave = await Leave.findOne({ _id: id, userId: req.user._id });
    if (!leave) {
      return res.status(404).json({ success: false, message: 'Leave request not found.' });
    }

    if (leave.status !== 'pending') {
      return res.status(400).json({ success: false, message: 'Only pending leave requests can be deleted directly.' });
    }

    await Leave.deleteOne({ _id: leave._id });
    res.json({ success: true, message: 'Leave request deleted.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const requestLeaveCancellation = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid leave ID.' });
    }

    const leave = await Leave.findOne({ _id: id, userId: req.user._id });
    if (!leave) {
      return res.status(404).json({ success: false, message: 'Leave request not found.' });
    }

    if (leave.status !== 'approved') {
      return res.status(400).json({ success: false, message: 'Cancellation notice is only available for approved leave.' });
    }

    if (normalizeDateOnly(leave.fromDate) <= normalizeDateOnly(new Date())) {
      return res.status(400).json({ success: false, message: 'Approved leave can only be cancelled before the start date.' });
    }

    if (getCancellationStatus(leave) === 'pending') {
      return res.status(400).json({ success: false, message: 'Cancellation notice already sent to upper management.' });
    }

    if (!reason?.trim()) {
      return res.status(400).json({ success: false, message: 'Please provide a notice reason for cancelling approved leave.' });
    }

    leave.cancellationRequested = true;
    leave.cancellationReason = reason.trim();
    leave.cancellationRequestedAt = new Date();
    leave.cancellationStatus = 'pending';
    leave.cancellationActionBy = null;
    leave.cancellationActionAt = null;
    appendHistory(leave, 'cancellation_requested', req.user._id, reason);
    await leave.save();

    const populatedLeave = await populateLeaveQuery(Leave.findById(leave._id)).lean();

    res.json({
      success: true,
      leave: formatLeaveResponse(populatedLeave),
      message: 'Cancellation notice sent to upper management.'
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const updateLeaveCancellationStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid leave ID.' });
    }

    if (!['boss', 'manager'].includes(req.user.role) || !req.user.organizationId) {
      return res.status(403).json({ success: false, message: 'Only managers and bosses can update cancellation requests.' });
    }

    await expirePendingLeaves({ organizationId: req.user.organizationId });

    const leave = await Leave.findById(id);
    if (!leave) {
      return res.status(404).json({ success: false, message: 'Leave request not found.' });
    }

    if (String(leave.organizationId) !== String(req.user.organizationId)) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    const targetUser = await User.findById(leave.userId).select('name role jobTitle avatar organizationId managerId casualLeaves sickLeaves leaveBalance');
    if (!targetUser) {
      return res.status(404).json({ success: false, message: 'User not found for this leave request.' });
    }

    if (!canManageLeave(req.user, targetUser)) {
      return res.status(403).json({ success: false, message: 'You cannot manage this cancellation request.' });
    }

    if (leave.status !== 'approved') {
      return res.status(400).json({ success: false, message: 'Only approved leaves can have cancellation requests reviewed.' });
    }

    const cancellationStatus = getCancellationStatus(leave);
    if (cancellationStatus !== 'pending') {
      return res.status(400).json({ success: false, message: 'No pending cancellation request found for this leave.' });
    }

    const dayCount = getLeaveDayCount(leave.fromDate, leave.toDate, leave.isHalfDay);

    if (status === 'approved') {
      await restoreLeaveBalance(targetUser, leave.type, dayCount);
      if (leave.unpaidDeduction > 0) {
        leave.unpaidDeduction = 0;
      }
      await Attendance.deleteMany({
        userId: targetUser._id,
        leaveId: leave._id
      });
      leave.status = 'cancelled';
      appendHistory(leave, 'cancelled', req.user._id, leave.cancellationReason || 'Approved leave cancellation request.');
    } else {
      appendHistory(leave, 'cancellation_rejected', req.user._id, 'Cancellation request rejected by management.');
    }

    leave.cancellationStatus = status;
    leave.cancellationActionBy = req.user._id;
    leave.cancellationActionAt = new Date();
    leave.approvedBy = req.user._id;
    await leave.save();

    const populatedLeave = await populateLeaveQuery(Leave.findById(leave._id)).lean();

    res.json({
      success: true,
      leave: formatLeaveResponse(populatedLeave),
      balances: getLeaveBalanceSnapshot(targetUser),
      message: status === 'approved' ? 'Cancellation request approved.' : 'Cancellation request rejected.'
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const getMyLeaves = async (req, res) => {
  try {
    await expirePendingLeaves({ userId: req.user._id });

    const leaves = await populateLeaveQuery(
      Leave.find({ userId: req.user._id }).sort({ createdAt: -1 })
    ).lean();

    const refreshedUser = await User.findById(req.user._id).select('casualLeaves sickLeaves leaveBalance');

    res.json({
      success: true,
      balances: getLeaveBalanceSnapshot(refreshedUser || req.user),
      leaves: leaves.map(formatLeaveResponse)
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const getTeamLeaves = async (req, res) => {
  try {
    if (!['boss', 'manager'].includes(req.user.role) || !req.user.organizationId) {
      return res.status(403).json({ success: false, message: 'Only managers and bosses can view team leaves.' });
    }

    await expirePendingLeaves({ organizationId: req.user.organizationId });

    const users = await buildVisibleUserQuery(req.user);
    const leaves = await populateLeaveQuery(
      Leave.find({ userId: { $in: users.map((user) => user._id) } }).sort({ createdAt: -1 })
    ).lean();

    res.json({
      success: true,
      leaves: leaves.map(formatLeaveResponse)
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const getLeaveCalendar = async (req, res) => {
  try {
    if (!['boss', 'manager'].includes(req.user.role) || !req.user.organizationId) {
      return res.status(403).json({ success: false, message: 'Only managers and bosses can view the leave calendar.' });
    }

    const start = normalizeDateOnly(req.query.fromDate);
    const end = normalizeDateOnly(req.query.toDate);
    if (!start || !end || start > end) {
      return res.status(400).json({ success: false, message: 'Provide a valid date range.' });
    }

    await expirePendingLeaves({ organizationId: req.user.organizationId });

    const users = await buildVisibleUserQuery(req.user);
    const leaves = await populateLeaveQuery(
      Leave.find({
        userId: { $in: users.map((user) => user._id) },
        status: { $in: ['approved', 'pending'] },
        fromDate: { $lte: end },
        toDate: { $gte: start }
      }).sort({ fromDate: 1, createdAt: -1 })
    ).lean();

    const calendar = enumerateLeaveDates(start, end).map((date) => {
      const dateKey = date.toISOString().slice(0, 10);
      const items = leaves
        .filter((leave) => {
          const leaveDates = enumerateLeaveDates(leave.fromDate, leave.toDate)
            .map((item) => item.toISOString().slice(0, 10));
          return leaveDates.includes(dateKey);
        })
        .map((leave) => ({
          _id: leave._id,
          status: leave.status,
          type: leave.type,
          isHalfDay: Boolean(leave.isHalfDay),
          user: leave.userId
        }));

      return { date: dateKey, items };
    });

    res.json({
      success: true,
      calendar,
      leaves: leaves.map(formatLeaveResponse)
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const updateLeaveStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid leave ID.' });
    }

    if (!['boss', 'manager'].includes(req.user.role) || !req.user.organizationId) {
      return res.status(403).json({ success: false, message: 'Only managers and bosses can update leave status.' });
    }

    await expirePendingLeaves({ organizationId: req.user.organizationId });

    const leave = await Leave.findById(id);
    if (!leave) {
      return res.status(404).json({ success: false, message: 'Leave request not found.' });
    }

    if (String(leave.organizationId) !== String(req.user.organizationId)) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    const targetUser = await User.findById(leave.userId).select('name role jobTitle avatar organizationId managerId casualLeaves sickLeaves leaveBalance');
    if (!targetUser) {
      return res.status(404).json({ success: false, message: 'User not found for this leave request.' });
    }

    if (!canManageLeave(req.user, targetUser)) {
      return res.status(403).json({ success: false, message: 'You cannot manage this leave request.' });
    }

    if (leave.status !== 'pending') {
      return res.status(400).json({ success: false, message: 'Only pending leaves can be updated.' });
    }

    const dayCount = getLeaveDayCount(leave.fromDate, leave.toDate, leave.isHalfDay);
    let historyNote = '';

    if (status === 'approved') {
      const { approvedType, note } = resolveApprovedLeaveType(leave, targetUser, dayCount);
      leave.type = approvedType;
      historyNote = note;
      await consumeLeaveBalance(targetUser, approvedType, dayCount);

      // Unpaid leave salary deduction (idempotent via unpaidDeduction field)
      if (approvedType === 'unpaid' && !leave.unpaidDeduction) {
        const perDay = Number(targetUser.salary?.base || 0) / WORKING_DAYS_PER_MONTH;
        const deduction = Math.round(perDay * dayCount);
        if (deduction > 0) {
          leave.unpaidDeduction = deduction;
          historyNote = [historyNote, `Unpaid leave: ₹${deduction} will be deducted from this month's salary.`].filter(Boolean).join(' ');
        }
      }

      // Apply late leave penalty once on approval — stored on leave doc, deducted at salary calculation time
      if (leave.isLate && !leave.penaltyApplied) {
        leave.penaltyApplied = true;
        historyNote = [historyNote, `Late leave penalty of ₹${LATE_LEAVE_PENALTY} will be deducted from this month's salary.`]
          .filter(Boolean).join(' ');
      }
    }

    leave.status = status;
    leave.approvedBy = req.user._id;
    appendHistory(leave, status, req.user._id, historyNote);
    await leave.save();

    if (status === 'approved') {
      await syncApprovedLeaveAttendance({ leave, user: targetUser });
    }

    const populatedLeave = await populateLeaveQuery(Leave.findById(leave._id)).lean();

    res.json({
      success: true,
      leave: formatLeaveResponse(populatedLeave),
      balances: getLeaveBalanceSnapshot(targetUser)
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  applyLeave,
  getMyLeaves,
  getTeamLeaves,
  getLeaveCalendar,
  updateLeaveStatus,
  updateMyLeave,
  deleteMyLeave,
  requestLeaveCancellation,
  updateLeaveCancellationStatus
};
