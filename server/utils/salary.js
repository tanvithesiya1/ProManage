const buildMonthRange = (month) => {
  const now = new Date();
  const resolved = month || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const [year, monthStr] = resolved.split('-').map(Number);
  if (!year || !monthStr || monthStr < 1 || monthStr > 12) {
    return { error: 'Invalid month format. Use YYYY-MM.' };
  }
  const start = new Date(year, monthStr - 1, 1, 0, 0, 0, 0);
  const end = new Date(year, monthStr, 0, 23, 59, 59, 999);
  return { start, end, month: resolved };
};

const getDueDateTime = (dueDate, dueTime) => {
  if (!dueDate) return null;
  const date = new Date(dueDate);
  if (Number.isNaN(date.getTime())) return null;
  if (typeof dueTime === 'string' && dueTime.includes(':')) {
    const [hours, minutes] = dueTime.split(':').map(Number);
    if (Number.isFinite(hours) && Number.isFinite(minutes)) {
      date.setHours(hours, minutes, 0, 0);
    }
  }
  return date;
};

const DEFAULT_RULES = {
  onTimeBonus:           { enabled: true, amount: 200 },
  highPriorityBonus:     { enabled: true, amount: 500 },
  lateCompletionFine:    { enabled: true, perDay: 20 },
  overdueIncompleteFine: { enabled: true, perDay: 20, flat: 100 },
  unpaidLeaveDeduction:  { enabled: true },
  lateLeaveRequestFine:  { enabled: true, amount: 100 }
};

const mergeRules = (orgRules) => {
  if (!orgRules || !orgRules.configured) return DEFAULT_RULES;
  return {
    onTimeBonus:           { ...DEFAULT_RULES.onTimeBonus,           ...orgRules.onTimeBonus },
    highPriorityBonus:     { ...DEFAULT_RULES.highPriorityBonus,     ...orgRules.highPriorityBonus },
    lateCompletionFine:    { ...DEFAULT_RULES.lateCompletionFine,    ...orgRules.lateCompletionFine },
    overdueIncompleteFine: { ...DEFAULT_RULES.overdueIncompleteFine, ...orgRules.overdueIncompleteFine },
    unpaidLeaveDeduction:  { ...DEFAULT_RULES.unpaidLeaveDeduction,  ...orgRules.unpaidLeaveDeduction },
    lateLeaveRequestFine:  { ...DEFAULT_RULES.lateLeaveRequestFine,  ...orgRules.lateLeaveRequestFine }
  };
};

const calculateSalaryBonus = (tasks, now = new Date(), orgRules) => {
  const rules = mergeRules(orgRules);
  const summary = {
    totalTasks: tasks.length,
    completedTasks: 0,
    onTimeTasks: 0,
    lateTasks: 0,
    incompleteTasks: 0,
    bonus: 0,
    taskBreakdown: []
  };

  tasks.forEach((task) => {
    const dueDateTime = getDueDateTime(task.dueDate, task.dueTime);
    const completedAt = task.completedAt ? new Date(task.completedAt) : null;
    const isCompleted = task.status === 'completed' && completedAt;
    const reasons = [];
    let taskBonus = 0;

    if (isCompleted) {
      summary.completedTasks += 1;
      if (dueDateTime && completedAt <= dueDateTime) {
        summary.onTimeTasks += 1;
        if (rules.onTimeBonus.enabled) {
          taskBonus += rules.onTimeBonus.amount;
          reasons.push({ label: 'On-time completion', amount: rules.onTimeBonus.amount });
        }
      } else if (dueDateTime && completedAt > dueDateTime) {
        summary.lateTasks += 1;
        if (rules.lateCompletionFine.enabled) {
          const lateDays = Math.ceil((completedAt - dueDateTime) / (1000 * 60 * 60 * 24));
          const fine = lateDays * rules.lateCompletionFine.perDay;
          taskBonus -= fine;
          reasons.push({ label: `Late by ${lateDays} day${lateDays > 1 ? 's' : ''}`, amount: -fine });
        }
      }
      if (task.priority === 'high' && rules.highPriorityBonus.enabled) {
        taskBonus += rules.highPriorityBonus.amount;
        reasons.push({ label: 'High priority bonus', amount: rules.highPriorityBonus.amount });
      }
    } else if (dueDateTime && dueDateTime < now) {
      summary.incompleteTasks += 1;
      if (rules.overdueIncompleteFine.enabled) {
        const lateDays = Math.ceil((now - dueDateTime) / (1000 * 60 * 60 * 24));
        const fine = lateDays * rules.overdueIncompleteFine.perDay + rules.overdueIncompleteFine.flat;
        taskBonus -= fine;
        reasons.push({ label: `Overdue by ${lateDays} day${lateDays > 1 ? 's' : ''} (incomplete)`, amount: -fine });
      }
    }

    summary.bonus += taskBonus;
    summary.taskBreakdown.push({
      _id: task._id,
      title: task.title || 'Untitled',
      priority: task.priority,
      status: task.status,
      dueDate: task.dueDate,
      totalAmount: taskBonus,
      reasons
    });
  });

  return summary;
};

// Weights used in score calculation
const WEIGHTS = {
  completionRate: 40,  // 40 pts max
  onTimeRate:     35,  // 35 pts max
  highPriority:   15,  // 15 pts max
  latePenalty:    10   // 10 pts deducted max
};

/**
 * calculatePerformanceMetrics
 * Pure function — receives already-computed summary from calculateSalaryBonus.
 * Returns { performanceScore, riskLevel, suggestedBonus, explanation }
 */
const calculatePerformanceMetrics = (summary) => {
  const {
    totalTasks,
    completedTasks,
    onTimeTasks,
    lateTasks,
    incompleteTasks
  } = summary;

  const explanation = [];
  let score = 0;

  if (totalTasks === 0) {
    return {
      performanceScore: 0,
      riskLevel: 'medium',
      suggestedBonus: 0,
      explanation: ['No tasks assigned this month.']
    };
  }

  // 1. Completion rate — 40 pts
  const completionRate = completedTasks / totalTasks;
  const completionScore = Math.round(completionRate * WEIGHTS.completionRate);
  score += completionScore;
  explanation.push(
    `Completion rate ${Math.round(completionRate * 100)}% → +${completionScore} pts`
  );

  // 2. On-time rate among completed — 35 pts
  const onTimeRate = completedTasks > 0 ? onTimeTasks / completedTasks : 0;
  const onTimeScore = Math.round(onTimeRate * WEIGHTS.onTimeRate);
  score += onTimeScore;
  explanation.push(
    `On-time rate ${Math.round(onTimeRate * 100)}% of completed → +${onTimeScore} pts`
  );

  // 3. High-priority completion bonus — 15 pts
  // Derived from taskBreakdown: count completed high-priority tasks
  const highPriorityCompleted = (summary.taskBreakdown || []).filter(
    (t) => t.priority === 'high' && t.status === 'completed'
  ).length;
  const highPriorityTotal = (summary.taskBreakdown || []).filter(
    (t) => t.priority === 'high'
  ).length;
  const highPriorityScore = highPriorityTotal > 0
    ? Math.round((highPriorityCompleted / highPriorityTotal) * WEIGHTS.highPriority)
    : WEIGHTS.highPriority; // no high-priority tasks = no penalty
  score += highPriorityScore;
  if (highPriorityTotal > 0) {
    explanation.push(
      `High-priority completion ${highPriorityCompleted}/${highPriorityTotal} → +${highPriorityScore} pts`
    );
  }

  // 4. Late/incomplete penalty — up to -10 pts
  const problemTasks = lateTasks + incompleteTasks;
  const penaltyRate = problemTasks / totalTasks;
  const penalty = Math.round(penaltyRate * WEIGHTS.latePenalty);
  score -= penalty;
  if (penalty > 0) {
    explanation.push(
      `${problemTasks} late/overdue task${problemTasks > 1 ? 's' : ''} → -${penalty} pts`
    );
  }

  const performanceScore = Math.max(0, Math.min(100, score));

  // Risk level
  let riskLevel;
  if (performanceScore >= 70) riskLevel = 'low';
  else if (performanceScore >= 40) riskLevel = 'medium';
  else riskLevel = 'high';

  // Suggested bonus: tiered on top of existing task-based bonus
  let suggestedBonus;
  if (performanceScore >= 85) suggestedBonus = 5000;
  else if (performanceScore >= 70) suggestedBonus = 3000;
  else if (performanceScore >= 50) suggestedBonus = 1000;
  else if (performanceScore >= 40) suggestedBonus = 0;
  else suggestedBonus = -1000; // recommended deduction flag

  explanation.push(`Performance score: ${performanceScore}/100 → Risk: ${riskLevel}`);

  return { performanceScore, riskLevel, suggestedBonus, explanation };
};

module.exports = { buildMonthRange, calculateSalaryBonus, getDueDateTime, calculatePerformanceMetrics, mergeRules, DEFAULT_RULES };
