import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Edit2, X } from 'lucide-react';
import {
  Chart as ChartJS,
  CategoryScale,
  Legend,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import toast from 'react-hot-toast';
import LoadingSpinner from '../components/LoadingSpinner';
import SalaryRulesSetup, {
  DEFAULT_SALARY_RULES,
  mergeSalaryRules
} from '../components/SalaryRulesSetup';
import { useAuth } from '../context/AuthContext';
import { salaryAPI, userAPI } from '../utils/api';
import { exportSalaryToCSV } from '../utils/export';
import { getAvatarColor, getInitials, getUserAvatarUrl } from '../utils/helpers';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend);

const buildMonthValue = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

const formatCurrency = (amount) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(amount ?? 0);

const ROLE_COLORS = {
  boss: 'bg-purple-500/20 text-purple-400',
  manager: 'bg-blue-500/20 text-blue-400',
  employee: 'bg-cyan-500/20 text-cyan-400',
  admin: 'bg-red-500/20 text-red-400'
};

const RISK_STYLES = {
  low: { badge: 'bg-green-500/20 text-green-400 border border-green-500/30', label: 'Low Risk' },
  medium: { badge: 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30', label: 'Medium Risk' },
  high: { badge: 'bg-red-500/20 text-red-400 border border-red-500/30', label: 'High Risk' }
};

const RULE_ROWS = [
  {
    key: 'onTimeBonus',
    label: 'On-time completed task',
    color: 'text-green-400',
    getValue: (rules) => `+${formatCurrency(rules.onTimeBonus.amount)}`
  },
  {
    key: 'highPriorityBonus',
    label: 'High priority task completed',
    color: 'text-green-400',
    getValue: (rules) => `+${formatCurrency(rules.highPriorityBonus.amount)}`
  },
  {
    key: 'lateCompletionFine',
    label: 'Late completed task',
    color: 'text-red-400',
    getValue: (rules) => `-(late days x ${formatCurrency(rules.lateCompletionFine.perDay)})`
  },
  {
    key: 'overdueIncompleteFine',
    label: 'Overdue incomplete task',
    color: 'text-red-400',
    getValue: (rules) =>
      `-(late days x ${formatCurrency(rules.overdueIncompleteFine.perDay)} + ${formatCurrency(rules.overdueIncompleteFine.flat)})`
  },
  {
    key: 'unpaidLeaveDeduction',
    label: 'Unpaid leave',
    color: 'text-orange-400',
    getValue: () => '-(base / 30 x days)'
  },
  {
    key: 'lateLeaveRequestFine',
    label: 'Late leave request',
    color: 'text-red-400',
    getValue: (rules) => `-${formatCurrency(rules.lateLeaveRequestFine.amount)} penalty`
  }
];

const trendOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: { legend: { position: 'bottom', labels: { color: '#94a3b8' } } },
  scales: {
    x: { ticks: { color: '#94a3b8' }, grid: { color: '#334155' } },
    y: {
      ticks: { color: '#94a3b8', callback: (value) => formatCurrency(value) },
      grid: { color: '#334155' }
    }
  }
};

const toMemberSummaryMap = (rows = []) =>
  rows.reduce((accumulator, row) => {
    accumulator[row._id] = row;
    return accumulator;
  }, {});

const RoleBadge = ({ role }) => (
  <span
    className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${
      ROLE_COLORS[role] || 'bg-gray-500/20 text-gray-400'
    }`}
  >
    {role}
  </span>
);

const ScoreBar = ({ score }) => {
  const color = score >= 70 ? 'bg-green-500' : score >= 40 ? 'bg-yellow-500' : 'bg-red-500';
  return (
    <div className="w-full bg-dark-300 rounded-full h-2 mt-2">
      <div className={`${color} h-2 rounded-full transition-all duration-500`} style={{ width: `${score}%` }} />
    </div>
  );
};

const PerformanceCard = ({ metrics }) => {
  if (!metrics) return null;

  const { performanceScore, riskLevel, suggestedBonus, explanation = [] } = metrics;
  const risk = RISK_STYLES[riskLevel] || RISK_STYLES.medium;

  return (
    <div className="card space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-dark-800">Performance Score</h2>
        <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${risk.badge}`}>{risk.label}</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <div className="flex items-end gap-2">
            <span className="text-4xl font-bold text-dark-800">{performanceScore}</span>
            <span className="text-dark-500 mb-1">/100</span>
          </div>
          <ScoreBar score={performanceScore} />
        </div>

        <div className="flex flex-col justify-center">
          <p className="text-sm text-dark-500">Suggested Bonus</p>
          <p
            className={`text-2xl font-semibold mt-1 ${
              suggestedBonus > 0 ? 'text-green-400' : suggestedBonus < 0 ? 'text-red-400' : 'text-dark-500'
            }`}
          >
            {suggestedBonus > 0 ? '+' : ''}
            {formatCurrency(suggestedBonus)}
          </p>
          <p className="text-xs text-dark-400 mt-1">Recommendation based on score</p>
        </div>
      </div>

      <div>
        <p className="text-xs font-medium text-dark-500 uppercase tracking-wide mb-2">Score Breakdown</p>
        <ul className="space-y-1">
          {explanation.map((line, index) => (
            <li key={`${line}-${index}`} className="flex items-start gap-2 text-sm text-dark-500">
              <span className="mt-0.5 text-dark-400">&gt;</span>
              <span>{line}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

const SalaryRulesCard = ({ rules, loading, canEdit, onEdit }) => {
  const effectiveRules = mergeSalaryRules(rules || DEFAULT_SALARY_RULES);

  return (
    <div className="card">
      <div className="flex items-center justify-between gap-3 mb-3">
        <div>
          <h2 className="text-lg font-semibold text-dark-800">Performance Bonus Rules</h2>
          <p className="text-sm text-dark-500 mt-1">
            {effectiveRules.configured ? 'Organization-specific rules are active.' : 'Default rules are currently active.'}
          </p>
        </div>
        {canEdit && (
          <button onClick={onEdit} className="btn btn-secondary text-sm">
            {effectiveRules.configured ? 'Edit Rules' : 'Setup Rules'}
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-8">
          <LoadingSpinner size="md" />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
          {RULE_ROWS.map((rule) => {
            const enabled = effectiveRules[rule.key]?.enabled;
            return (
              <div key={rule.key} className={`flex items-center gap-2 ${enabled ? rule.color : 'text-dark-400'}`}>
                <span>{enabled ? '[on]' : '[off]'}</span>
                <span>{rule.label}:</span>
                <strong>{enabled ? rule.getValue(effectiveRules) : 'Disabled'}</strong>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

const SalaryDetail = ({
  summary,
  trend,
  trendLoading,
  rules,
  rulesLoading,
  canEditRules,
  onEditRules,
  canEditSalary,
  onEditSalary
}) => {
  const avatarUrl = getUserAvatarUrl(summary?.avatar);
  const hasFixedSalary = Number(summary?.baseSalary || 0) > 0;

  const trendData = useMemo(
    () => ({
      labels: trend.map((item) => item.month),
      datasets: [
        {
          label: 'Final Salary',
          data: trend.map((item) => item.finalSalary),
          borderColor: '#22c55e',
          backgroundColor: 'rgba(34,197,94,0.2)',
          tension: 0.3
        },
        {
          label: 'Bonus/Deduction',
          data: trend.map((item) => item.bonus),
          borderColor: '#3b82f6',
          backgroundColor: 'rgba(59,130,246,0.2)',
          tension: 0.3
        }
      ]
    }),
    [trend]
  );

  if (!summary) {
    return <div className="card text-center py-8 text-dark-500">No salary data available.</div>;
  }

  return (
    <div className="space-y-4">
      <div className="card flex items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={summary.name || 'Profile'}
              className="w-12 h-12 rounded-full object-cover border border-dark-300 shrink-0"
            />
          ) : (
            <div
              className={`w-12 h-12 rounded-full flex items-center justify-center text-white text-xl font-bold shrink-0 ${getAvatarColor(summary.name)}`}
            >
              {getInitials(summary.name)}
            </div>
          )}
          <div>
            <p className="text-lg font-semibold text-dark-800">{summary.name}</p>
            <p className="text-sm text-dark-500">{summary.jobTitle || '-'}</p>
            <div className="mt-1">
              <RoleBadge role={summary.role} />
            </div>
          </div>
        </div>
        {canEditSalary && (
          <button
            type="button"
            onClick={onEditSalary}
            className="inline-flex items-center gap-2 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-sm font-medium text-blue-300 transition-colors hover:bg-blue-500/20"
          >
            <Edit2 size={16} />
            Edit Salary
          </button>
        )}
      </div>

      {hasFixedSalary && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="card">
              <p className="text-sm text-dark-500">Base Salary</p>
              <p className="text-2xl font-semibold text-dark-800 mt-2">{formatCurrency(summary.baseSalary)}</p>
              <p className="text-xs text-dark-400 mt-1">Fixed monthly pay</p>
            </div>
            <div className="card">
              <p className="text-sm text-dark-500">Performance Adjustment</p>
              <p className={`text-2xl font-semibold mt-2 ${summary.bonus >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                {summary.bonus >= 0 ? '+' : ''}
                {formatCurrency(summary.bonus)}
              </p>
              <p className="text-xs text-dark-400 mt-1">Based on task performance</p>
            </div>
            <div className="card border border-blue-500/30">
              <p className="text-sm text-dark-500">Final Salary</p>
              <p className="text-2xl font-semibold text-blue-400 mt-2">{formatCurrency(summary.finalSalary)}</p>
              <p className="text-xs text-dark-400 mt-1">Base + adjustment</p>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'Total Tasks', value: summary.totalTasks, color: 'text-dark-800' },
              { label: 'Completed', value: summary.completedTasks, color: 'text-green-500' },
              { label: 'On-Time', value: summary.onTimeTasks, color: 'text-cyan-400' },
              { label: 'Late / Overdue', value: (summary.lateTasks ?? 0) + (summary.incompleteTasks ?? 0), color: 'text-red-500' }
            ].map((item) => (
              <div key={item.label} className="card text-center">
                <p className="text-sm text-dark-500">{item.label}</p>
                <p className={`text-3xl font-bold mt-2 ${item.color}`}>{item.value}</p>
              </div>
            ))}
          </div>

          {((summary.unpaidLeaveDays ?? 0) > 0 || (summary.lateLeavePenalty ?? 0) > 0) && (
            <div className="card space-y-2">
              <h2 className="text-lg font-semibold text-dark-800">Leave Deductions</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                {(summary.unpaidLeaveDays ?? 0) > 0 && (
                  <div className="rounded-lg bg-orange-500/10 border border-orange-500/20 p-3">
                    <p className="text-orange-300">Unpaid Leave Days</p>
                    <p className="text-xl font-semibold text-orange-200 mt-1">
                      {summary.unpaidLeaveDays} day{summary.unpaidLeaveDays > 1 ? 's' : ''}
                    </p>
                    <p className="text-orange-400 mt-1">-{formatCurrency(summary.unpaidLeaveDeduction)}</p>
                  </div>
                )}
                {(summary.lateLeavePenalty ?? 0) > 0 && (
                  <div className="rounded-lg bg-red-500/10 border border-red-500/20 p-3">
                    <p className="text-red-300">Late Leave Penalty</p>
                    <p className="text-xl font-semibold text-red-200 mt-1">-{formatCurrency(summary.lateLeavePenalty)}</p>
                    <p className="text-red-400 mt-1">Applied on approval</p>
                  </div>
                )}
              </div>
            </div>
          )}

          <PerformanceCard metrics={summary.performanceMetrics} />

          {summary.taskBreakdown?.length > 0 && (
            <div className="card">
              <h2 className="text-lg font-semibold text-dark-800 mb-3">Task-wise Salary Breakdown</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-dark-400 border-b border-dark-300">
                      <th className="text-left py-2 pr-4">Task</th>
                      <th className="text-left py-2 pr-4">Priority</th>
                      <th className="text-left py-2 pr-4">Status</th>
                      <th className="text-left py-2 pr-4">Reason</th>
                      <th className="text-right py-2">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.taskBreakdown.map((task, index) =>
                      task.reasons.length === 0 ? (
                        <tr key={task._id || index} className="border-b border-dark-200">
                          <td className="py-2 pr-4 text-dark-600">{task.title}</td>
                          <td className="py-2 pr-4 capitalize text-dark-500">{task.priority}</td>
                          <td className="py-2 pr-4 capitalize text-dark-500">{task.status}</td>
                          <td className="py-2 pr-4 text-dark-400 italic">No impact</td>
                          <td className="py-2 text-right text-dark-400">Rs 0</td>
                        </tr>
                      ) : (
                        task.reasons.map((reason, reasonIndex) => (
                          <tr key={`${task._id || index}-${reasonIndex}`} className="border-b border-dark-200">
                            {reasonIndex === 0 && (
                              <>
                                <td className="py-2 pr-4 text-dark-600" rowSpan={task.reasons.length}>
                                  {task.title}
                                </td>
                                <td className="py-2 pr-4 capitalize text-dark-500" rowSpan={task.reasons.length}>
                                  {task.priority}
                                </td>
                                <td className="py-2 pr-4 capitalize text-dark-500" rowSpan={task.reasons.length}>
                                  {task.status}
                                </td>
                              </>
                            )}
                            <td className={`py-2 pr-4 ${reason.amount >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                              {reason.label}
                            </td>
                            <td
                              className={`py-2 text-right font-medium ${reason.amount >= 0 ? 'text-green-400' : 'text-red-400'}`}
                            >
                              {reason.amount >= 0 ? '+' : '-'}
                              {formatCurrency(Math.abs(reason.amount))}
                            </td>
                          </tr>
                        ))
                      )
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-dark-300">
                      <td colSpan={4} className="py-2 pr-4 text-right text-dark-500 font-medium">
                        Total Adjustment
                      </td>
                      <td className={`py-2 text-right font-bold ${summary.bonus >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                        {summary.bonus >= 0 ? '+' : '-'}
                        {formatCurrency(Math.abs(summary.bonus))}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      <SalaryRulesCard rules={rules} loading={rulesLoading} canEdit={canEditRules} onEdit={onEditRules} />

      <div className="card">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold text-dark-800">6-Month Salary Trend</h2>
          <span className="text-xs text-dark-500">Based on due date month</span>
        </div>
        {trendLoading ? (
          <div className="flex items-center justify-center h-48">
            <LoadingSpinner size="lg" />
          </div>
        ) : trend.length === 0 ? (
          <p className="text-sm text-dark-500">No trend data available.</p>
        ) : (
          <div className="h-56">
            <Line data={trendData} options={trendOptions} />
          </div>
        )}
      </div>
    </div>
  );
};

const SalaryDashboard = () => {
  const { user } = useAuth();
  const [month, setMonth] = useState(buildMonthValue());

  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState(null);
  const [trend, setTrend] = useState([]);
  const [trendLoading, setTrendLoading] = useState(false);

  const [teamLoading, setTeamLoading] = useState(false);
  const [teamMembers, setTeamMembers] = useState([]);
  const [teamSummaries, setTeamSummaries] = useState({});

  const [selectedMember, setSelectedMember] = useState(null);
  const [memberTrend, setMemberTrend] = useState([]);
  const [memberTrendLoading, setMemberTrendLoading] = useState(false);

  const [rulesLoading, setRulesLoading] = useState(false);
  const [rulesSaving, setRulesSaving] = useState(false);
  const [salaryRules, setSalaryRules] = useState(DEFAULT_SALARY_RULES);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [showSalaryModal, setShowSalaryModal] = useState(false);
  const [salaryInput, setSalaryInput] = useState('');
  const [salarySaving, setSalarySaving] = useState(false);

  const isBoss = user?.role === 'boss';
  const isTeamViewer = ['boss', 'manager'].includes(user?.role);
  const memberSummary = selectedMember ? teamSummaries[selectedMember._id] || null : null;

  const fetchSummary = useCallback(
    (id) => salaryAPI.getSalary(id, { month }).then((response) => response.data),
    [month]
  );

  const fetchTrend = useCallback(
    (id) => salaryAPI.getSalaryTrend(id, { month, months: 6 }).then((response) => response.data.trend || []),
    [month]
  );

  const fetchTeamSalaries = useCallback(async () => {
    if (!isTeamViewer || !user?.id) return;

    setTeamLoading(true);
    try {
      const response = await salaryAPI.getTeamSalaries({ month });
      const rows = response.data.users || [];
      setTeamMembers(rows.map(({ _id, name, role, jobTitle }) => ({ _id, name, role, jobTitle })));
      setTeamSummaries(toMemberSummaryMap(rows));
    } catch (error) {
      toast.error('Failed to load team salaries');
    } finally {
      setTeamLoading(false);
    }
  }, [isTeamViewer, month, user?.id]);

  const fetchRules = useCallback(async () => {
    if (!user?.organizationId || user?.role === 'admin') return;

    setRulesLoading(true);
    try {
      const response = await salaryAPI.getRules();
      const nextRules = mergeSalaryRules(response.data?.salaryRules);
      setSalaryRules(nextRules);
    } catch (error) {
      if (error.response?.status !== 403) {
        toast.error('Failed to load salary rules');
      }
    } finally {
      setRulesLoading(false);
    }
  }, [isBoss, user?.organizationId, user?.role]);

  useEffect(() => {
    if (!user?.id) return;

    setLoading(true);
    fetchSummary(user.id)
      .then(setSummary)
      .catch(() => toast.error('Failed to load salary summary'))
      .finally(() => setLoading(false));

    setTrendLoading(true);
    fetchTrend(user.id)
      .then(setTrend)
      .catch(() => {})
      .finally(() => setTrendLoading(false));
  }, [fetchSummary, fetchTrend, user?.id]);

  useEffect(() => {
    fetchRules();
  }, [fetchRules]);

  useEffect(() => {
    const hasFixedSalary = Number(summary?.baseSalary || 0) > 0;

    if (!isBoss) return;
    if (!hasFixedSalary) {
      setShowRulesModal(false);
      return;
    }

    if (!rulesLoading && !salaryRules.configured) {
      setShowRulesModal(true);
    }
  }, [isBoss, rulesLoading, salaryRules.configured, summary?.baseSalary]);

  useEffect(() => {
    fetchTeamSalaries();
  }, [fetchTeamSalaries]);

  useEffect(() => {
    if (!selectedMember) return;

    setMemberTrendLoading(true);
    setMemberTrend([]);

    fetchTrend(selectedMember._id)
      .then(setMemberTrend)
      .catch(() => {})
      .finally(() => setMemberTrendLoading(false));
  }, [fetchTrend, month, selectedMember]);

  const handleSaveRules = async (rules) => {
    setRulesSaving(true);
    try {
      const response = await salaryAPI.saveRules(rules);
      setSalaryRules(mergeSalaryRules(response.data?.salaryRules));
      setShowRulesModal(false);
      toast.success('Performance bonus rules saved');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to save salary rules');
    } finally {
      setRulesSaving(false);
    }
  };

  const openSalaryModal = () => {
    setSalaryInput(String(summary?.baseSalary ?? 0));
    setShowSalaryModal(true);
  };

  const handleSaveSalary = async () => {
    const parsedSalary = Number(salaryInput);

    if (!Number.isFinite(parsedSalary) || parsedSalary < 0) {
      toast.error('Enter a valid fixed salary');
      return;
    }

    setSalarySaving(true);
    try {
      await userAPI.updateUserSalary(user.id, parsedSalary);
      const [nextSummary, nextTrend] = await Promise.all([fetchSummary(user.id), fetchTrend(user.id)]);
      setSummary(nextSummary);
      setTrend(nextTrend);
      await fetchTeamSalaries();
      setShowSalaryModal(false);
      toast.success('Fixed salary updated');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to update salary');
    } finally {
      setSalarySaving(false);
    }
  };

  const handleExport = () => {
    const rows = [];
    if (summary) rows.push({ ...summary, name: user?.name, month });
    teamMembers.forEach((member) => {
      const teamSummary = teamSummaries[member._id];
      if (teamSummary && !teamSummary.error) {
        rows.push({ ...teamSummary, name: member.name, month });
      }
    });
    exportSalaryToCSV(rows, 'salary-report');
  };

  if (user?.role === 'admin') {
    return (
      <div className="card text-center py-12">
        <h3 className="text-lg font-medium text-dark-600 mb-2">Salary Access Disabled</h3>
        <p className="text-dark-500">Admin accounts do not have a salary dashboard.</p>
      </div>
    );
  }

  return (
    <>
      {showRulesModal && isBoss && (
        <SalaryRulesSetup
          initialRules={salaryRules}
          onSave={handleSaveRules}
          onSkip={salaryRules.configured ? () => setShowRulesModal(false) : null}
          saving={rulesSaving}
          description={
            salaryRules.configured
              ? 'Only the boss can update these performance bonus rules for the organization.'
              : 'Set your organization performance bonus rules here. After setup, only the boss can change them.'
          }
          saveLabel={salaryRules.configured ? 'Update Rules' : 'Save Rules'}
        />
      )}

      {showSalaryModal && isBoss && (
        <div className="modal-overlay" onClick={() => !salarySaving && setShowSalaryModal(false)}>
          <div className="modal-content max-w-md" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-xl font-bold text-dark-800">Edit Fixed Salary</h2>
                <p className="text-sm text-dark-500 mt-1">Set the boss fixed monthly salary. Keep `0` if not fixed yet.</p>
              </div>
              <button
                type="button"
                onClick={() => !salarySaving && setShowSalaryModal(false)}
                className="text-dark-400 hover:text-dark-600"
              >
                <X size={20} />
              </button>
            </div>

            <div>
              <label className="block text-sm font-medium text-dark-700 mb-2">Fixed Salary (₹)</label>
              <input
                type="number"
                min="0"
                step="1"
                value={salaryInput}
                onChange={(event) => setSalaryInput(event.target.value)}
                className="input"
                placeholder="e.g. 50000"
              />
            </div>

            <div className="flex justify-end gap-3 mt-6">
              <button
                type="button"
                onClick={() => setShowSalaryModal(false)}
                className="btn btn-secondary"
                disabled={salarySaving}
              >
                Cancel
              </button>
              <button type="button" onClick={handleSaveSalary} className="btn btn-primary" disabled={salarySaving}>
                {salarySaving ? 'Saving...' : 'Save Salary'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-dark-800">Salary Dashboard</h1>
            <p className="text-dark-500 mt-1">Track base pay, performance bonus, and deductions.</p>
          </div>
          <div className="flex items-center gap-3">
            <label className="text-sm text-dark-500">Month</label>
            <input
              type="month"
              value={month}
              onChange={(event) => setMonth(event.target.value)}
              className="input w-40"
            />
            <button className="btn btn-secondary" onClick={handleExport}>
              Export CSV
            </button>
          </div>
        </div>

        <div>
          <h2 className="text-base font-semibold text-dark-600 mb-3">My Salary</h2>
          {loading ? (
            <div className="flex items-center justify-center h-48">
              <LoadingSpinner size="lg" />
            </div>
          ) : (
            <SalaryDetail
              summary={summary}
              trend={trend}
              trendLoading={trendLoading}
              rules={salaryRules}
              rulesLoading={rulesLoading}
              canEditRules={isBoss}
              onEditRules={() => setShowRulesModal(true)}
              canEditSalary={isBoss}
              onEditSalary={openSalaryModal}
            />
          )}
        </div>

        {isTeamViewer && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-dark-600">Team Salary Overview</h2>

            <div className="card">
              {teamLoading ? (
                <div className="flex items-center justify-center h-40">
                  <LoadingSpinner size="lg" />
                </div>
              ) : teamMembers.length === 0 ? (
                <p className="text-sm text-dark-500">No team members to display.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-dark-400 border-b border-dark-300">
                        <th className="text-left py-2 pr-4">Name</th>
                        <th className="text-left py-2 pr-4">Job Title</th>
                        <th className="text-left py-2 pr-4">Role</th>
                        <th className="text-right py-2 pr-4">Base Salary</th>
                        <th className="text-right py-2 pr-4">Adjustment</th>
                        <th className="text-right py-2 pr-4">Final Salary</th>
                        <th className="text-right py-2">Details</th>
                      </tr>
                    </thead>
                    <tbody>
                      {teamMembers.map((member) => {
                        const teamSummary = teamSummaries[member._id];
                        const isSelected = selectedMember?._id === member._id;

                        return (
                          <tr
                            key={member._id}
                            className={`border-b border-dark-200 transition-colors ${
                              isSelected ? 'bg-blue-500/10' : 'hover:bg-dark-100/50'
                            }`}
                          >
                            <td className="py-3 pr-4 font-medium text-dark-800">{member.name}</td>
                            <td className="py-3 pr-4 text-dark-500">{teamSummary?.jobTitle || member.jobTitle || '-'}</td>
                            <td className="py-3 pr-4">
                              <RoleBadge role={member.role} />
                            </td>
                            {teamSummary?.error ? (
                              <td colSpan={3} className="py-3 text-red-500 text-center">
                                Unable to load
                              </td>
                            ) : (
                              <>
                                <td className="py-3 pr-4 text-right text-dark-600">{formatCurrency(teamSummary?.baseSalary)}</td>
                                <td
                                  className={`py-3 pr-4 text-right ${
                                    (teamSummary?.bonus ?? 0) >= 0 ? 'text-green-500' : 'text-red-500'
                                  }`}
                                >
                                  {(teamSummary?.bonus ?? 0) >= 0 ? '+' : ''}
                                  {formatCurrency(teamSummary?.bonus)}
                                </td>
                                <td className="py-3 pr-4 text-right font-semibold text-blue-400">
                                  {formatCurrency(teamSummary?.finalSalary)}
                                </td>
                              </>
                            )}
                            <td className="py-3 text-right">
                              <button
                                onClick={() => setSelectedMember(isSelected ? null : member)}
                                className={`text-xs px-3 py-1 rounded-md transition-colors ${
                                  isSelected
                                    ? 'bg-blue-500/30 text-blue-300'
                                    : 'bg-dark-200 text-dark-500 hover:bg-blue-500/20 hover:text-blue-400'
                                }`}
                              >
                                {isSelected ? 'Hide' : 'View'}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {selectedMember && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-semibold text-dark-600">{selectedMember.name}&apos;s Full Salary Detail</h3>
                  <button onClick={() => setSelectedMember(null)} className="text-xs text-dark-400 hover:text-dark-600">
                    Close
                  </button>
                </div>
                <SalaryDetail
                  summary={memberSummary}
                  trend={memberTrend}
                  trendLoading={memberTrendLoading}
                  rules={salaryRules}
                  rulesLoading={rulesLoading}
                  canEditRules={false}
                  onEditRules={() => {}}
                  canEditSalary={false}
                  onEditSalary={() => {}}
                />
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
};

export default SalaryDashboard;
