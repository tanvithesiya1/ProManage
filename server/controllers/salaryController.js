const mongoose = require('mongoose');
const User = require('../models/User');
const Task = require('../models/Task');
const Leave = require('../models/Leave');
const Organization = require('../models/Organization');
const { buildMonthRange, calculateSalaryBonus, calculatePerformanceMetrics, mergeRules } = require('../utils/salary');
const { enumerateLeaveDates, getLeaveDayCount } = require('../utils/leave');
const { LATE_LEAVE_PENALTY } = require('../config/constants');

const canAccessSalary = async (viewer, targetUser) => {
  if (viewer.role === 'admin') return true;
  if (String(viewer._id) === String(targetUser._id)) return true;
  if (!viewer.organizationId || !targetUser.organizationId) return false;
  if (String(viewer.organizationId) !== String(targetUser.organizationId)) return false;
  if (viewer.role === 'boss') return true;
  if (viewer.role === 'manager') {
    return String(targetUser.managerId) === String(viewer._id) || String(targetUser._id) === String(viewer._id);
  }
  return false;
};

const getOrgRules = async (organizationId) => {
  if (!organizationId) return null;
  const org = await Organization.findById(organizationId).select('salaryRules').lean();
  return org?.salaryRules || null;
};

const buildSalaryPayload = async (targetUser, month, orgRules) => {
  const monthRange = buildMonthRange(month);
  if (monthRange.error) return { error: monthRange.error };

  const tasks = await Task.find({
    assignedTo: targetUser._id,
    dueDate: { $gte: monthRange.start, $lte: monthRange.end }
  }).select('title dueDate dueTime priority status completedAt').lean();

  const rules = mergeRules(orgRules);
  const summary = calculateSalaryBonus(tasks, new Date(), orgRules);
  const baseSalary = Number(targetUser.salary?.base || 0);

  const approvedLeaves = await Leave.find({
    userId: targetUser._id,
    status: 'approved',
    fromDate: { $lte: monthRange.end },
    toDate: { $gte: monthRange.start }
  }).select('type fromDate toDate isHalfDay isLate penaltyApplied').lean();

  const unpaidLeaveDays = approvedLeaves.reduce((count, leave) => (
    count + (leave.type === 'unpaid'
      ? Math.min(
          getLeaveDayCount(leave.fromDate, leave.toDate, leave.isHalfDay),
          enumerateLeaveDates(leave.fromDate, leave.toDate)
            .filter((date) => date >= monthRange.start && date <= monthRange.end)
            .length
        )
      : 0)
  ), 0);

  const rawLateLeavePenalty = approvedLeaves.reduce((total, leave) => (
    total + (leave.isLate && leave.penaltyApplied ? LATE_LEAVE_PENALTY : 0)
  ), 0);

  const perDaySalary = baseSalary > 0 ? Math.round(baseSalary / 30) : 0;
  const unpaidLeaveDeduction = rules.unpaidLeaveDeduction.enabled ? unpaidLeaveDays * perDaySalary : 0;
  const lateLeavePenalty = rules.lateLeaveRequestFine.enabled ? rawLateLeavePenalty : 0;
  const bonus = summary.bonus - unpaidLeaveDeduction - lateLeavePenalty;
  const performanceMetrics = calculatePerformanceMetrics(summary);
  const taskBreakdown = [...summary.taskBreakdown];

  if (unpaidLeaveDeduction > 0) {
    taskBreakdown.push({
      _id: `leave-unpaid-${targetUser._id}-${monthRange.month}`,
      title: 'Unpaid Leave Deduction',
      priority: 'medium',
      status: 'approved',
      dueDate: monthRange.end,
      totalAmount: -unpaidLeaveDeduction,
      reasons: [{ label: `${unpaidLeaveDays} unpaid leave day${unpaidLeaveDays > 1 ? 's' : ''}`, amount: -unpaidLeaveDeduction }]
    });
  }

  if (lateLeavePenalty > 0) {
    taskBreakdown.push({
      _id: `leave-late-${targetUser._id}-${monthRange.month}`,
      title: 'Late Leave Penalty',
      priority: 'medium',
      status: 'approved',
      dueDate: monthRange.end,
      totalAmount: -lateLeavePenalty,
      reasons: [{ label: 'Late leave request penalty', amount: -lateLeavePenalty }]
    });
  }

  return {
    success: true,
    month: monthRange.month,
    _id: targetUser._id,
    name: targetUser.name,
    avatar: targetUser.avatar || '',
    role: targetUser.role,
    jobTitle: targetUser.jobTitle || '',
    baseSalary,
    totalTasks: summary.totalTasks,
    completedTasks: summary.completedTasks,
    onTimeTasks: summary.onTimeTasks,
    lateTasks: summary.lateTasks,
    incompleteTasks: summary.incompleteTasks,
    unpaidLeaveDays,
    unpaidLeaveDeduction,
    lateLeavePenalty,
    bonus,
    finalSalary: baseSalary + bonus,
    taskBreakdown,
    performanceMetrics
  };
};

const getSalarySummary = async (req, res) => {
  try {
    const { userId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID' });
    }
    const monthRange = buildMonthRange(req.query?.month);
    if (monthRange.error) return res.status(400).json({ success: false, message: monthRange.error });

    const targetUser = await User.findById(userId).select('name avatar role jobTitle organizationId managerId salary isActive');
    if (!targetUser || !targetUser.isActive) {
      return res.status(404).json({ success: false, message: 'User not found or inactive' });
    }
    const allowed = await canAccessSalary(req.user, targetUser);
    if (!allowed) return res.status(403).json({ success: false, message: 'Access denied' });

    const orgRules = await getOrgRules(targetUser.organizationId);
    const payload = await buildSalaryPayload(targetUser, monthRange.month, orgRules);
    res.json(payload);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const getTeamSalarySummaries = async (req, res) => {
  try {
    const monthRange = buildMonthRange(req.query?.month);
    if (monthRange.error) return res.status(400).json({ success: false, message: monthRange.error });

    let users = [];
    if (req.user.role === 'admin') {
      users = await User.find({ isActive: true, role: { $in: ['boss', 'manager', 'employee'] } })
        .select('name avatar role jobTitle organizationId managerId salary isActive').lean();
    } else if (req.user.organizationId) {
      const baseQuery = { organizationId: req.user.organizationId, isActive: true };
      users = req.user.role === 'manager'
        ? await User.find({ ...baseQuery, $or: [{ _id: req.user._id }, { managerId: req.user._id }] })
            .select('name avatar role jobTitle organizationId managerId salary isActive').lean()
        : await User.find(baseQuery)
            .select('name avatar role jobTitle organizationId managerId salary isActive').lean();
    }

    const visibleUsers = users.filter((u) =>
      ['boss', 'manager', 'employee'].includes(u.role) && String(u._id) !== String(req.user._id)
    );

    const orgRules = await getOrgRules(req.user.organizationId);
    const summaries = await Promise.all(visibleUsers.map((u) => buildSalaryPayload(u, monthRange.month, orgRules)));
    res.json({ success: true, users: summaries });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const getSalaryTrend = async (req, res) => {
  try {
    const { userId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID' });
    }
    const monthsToShow = Math.max(1, Math.min(Number(req.query?.months) || 6, 12));
    const endRange = buildMonthRange(req.query?.month);
    if (endRange.error) return res.status(400).json({ success: false, message: endRange.error });

    const targetUser = await User.findById(userId).select('name avatar role jobTitle organizationId managerId salary isActive');
    if (!targetUser || !targetUser.isActive) {
      return res.status(404).json({ success: false, message: 'User not found or inactive' });
    }
    const allowed = await canAccessSalary(req.user, targetUser);
    if (!allowed) return res.status(403).json({ success: false, message: 'Access denied' });

    const end = new Date(endRange.end);
    const start = new Date(end.getFullYear(), end.getMonth() - (monthsToShow - 1), 1, 0, 0, 0, 0);

    const tasks = await Task.find({ assignedTo: targetUser._id, dueDate: { $gte: start, $lte: end } })
      .select('dueDate dueTime priority status completedAt').lean();

    const monthBuckets = new Map();
    for (let i = monthsToShow - 1; i >= 0; i -= 1) {
      const d = new Date(end.getFullYear(), end.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      monthBuckets.set(key, []);
    }
    tasks.forEach((task) => {
      const due = new Date(task.dueDate);
      const key = `${due.getFullYear()}-${String(due.getMonth() + 1).padStart(2, '0')}`;
      if (monthBuckets.has(key)) monthBuckets.get(key).push(task);
    });

    const orgRules = await getOrgRules(targetUser.organizationId);
    const baseSalary = Number(targetUser.salary?.base || 0);
    const trend = Array.from(monthBuckets.entries()).map(([month, items]) => {
      const summary = calculateSalaryBonus(items, new Date(), orgRules);
      return { month, bonus: summary.bonus, finalSalary: baseSalary + summary.bonus };
    });

    res.json({ success: true, trend });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const getSalaryRules = async (req, res) => {
  try {
    if (!req.user.organizationId || !['boss', 'manager', 'employee'].includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }
    const org = await Organization.findById(req.user.organizationId).select('salaryRules').lean();
    if (!org) return res.status(404).json({ success: false, message: 'Organization not found' });
    res.json({ success: true, salaryRules: org.salaryRules || {} });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const saveSalaryRules = async (req, res) => {
  try {
    if (req.user.role !== 'boss') {
      return res.status(403).json({ success: false, message: 'Only boss can manage salary rules' });
    }
    const rules = { ...req.body, configured: true };
    const org = await Organization.findByIdAndUpdate(
      req.user.organizationId,
      { $set: { salaryRules: rules } },
      { new: true, runValidators: true }
    ).select('salaryRules');
    if (!org) return res.status(404).json({ success: false, message: 'Organization not found' });
    res.json({ success: true, salaryRules: org.salaryRules });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = { getSalarySummary, getTeamSalarySummaries, getSalaryTrend, getSalaryRules, saveSalaryRules };
