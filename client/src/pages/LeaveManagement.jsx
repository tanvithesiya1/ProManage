import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import LoadingSpinner from '../components/LoadingSpinner';
import { leaveAPI } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { formatDate, getAvatarColor, getInitials, getUserAvatarUrl } from '../utils/helpers';
import ActionDialog from '../components/ActionDialog';

const buildDateValue = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const buildMinimumLeaveDate = () => {
  const date = new Date();
  date.setDate(date.getDate() + 2);
  return buildDateValue(date);
};

const buildCalendarEndDate = (startValue) => {
  const end = new Date(startValue);
  end.setDate(end.getDate() + 13);
  return buildDateValue(end);
};

const calculateRequestedDays = (fromDate, toDate, isHalfDay) => {
  if (!fromDate || !toDate) return 0;
  const start = new Date(fromDate);
  const end = new Date(toDate);
  start.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) return 0;
  if (isHalfDay) return 0.5;
  return ((end - start) / (1000 * 60 * 60 * 24)) + 1;
};

const statusClasses = {
  pending: 'bg-yellow-500/15 text-yellow-300 border-yellow-500/20',
  approved: 'bg-green-500/15 text-green-300 border-green-500/20',
  rejected: 'bg-red-500/15 text-red-300 border-red-500/20',
  cancelled: 'bg-slate-500/15 text-slate-300 border-slate-500/20',
  expired: 'bg-orange-500/15 text-orange-300 border-orange-500/20'
};

const typeClasses = {
  casual: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/20',
  sick: 'bg-green-500/15 text-green-300 border-green-500/20',
  unpaid: 'bg-orange-500/15 text-orange-300 border-orange-500/20'
};

const cancellationClasses = {
  pending: 'bg-yellow-500/15 text-yellow-300 border-yellow-500/20',
  approved: 'bg-green-500/15 text-green-300 border-green-500/20',
  rejected: 'bg-red-500/15 text-red-300 border-red-500/20'
};

const actionLabels = {
  submitted: 'Submitted',
  approved: 'Approved',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
  expired: 'Expired',
  cancellation_requested: 'Cancellation Requested',
  cancellation_rejected: 'Cancellation Rejected'
};

const LeaveBalanceCard = ({ label, value, tone, hint }) => (
  <div className={`rounded-xl border p-4 ${tone}`}>
    <p className="text-sm">{label}</p>
    <p className="mt-2 text-2xl font-semibold">{value}</p>
    {hint ? <p className="mt-1 text-xs opacity-80">{hint}</p> : null}
  </div>
);

const Badge = ({ value, classes }) => (
  <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium capitalize ${classes}`}>
    {value}
  </span>
);

const LeaveHistory = ({ history }) => {
  if (!history?.length) return null;

  return (
    <div className="mt-3 rounded-lg bg-dark-100/60 p-3">
      <p className="text-sm text-dark-500">History</p>
      <div className="mt-2 space-y-2">
        {history.map((entry, index) => (
          <div key={`${entry.action}-${entry.date}-${index}`} className="flex items-start justify-between gap-3 text-xs">
            <div>
              <p className="text-dark-800">{actionLabels[entry.action] || entry.action}</p>
              {entry.note ? <p className="mt-1 text-dark-500">{entry.note}</p> : null}
            </div>
            <div className="text-right text-dark-500">
              <p>{entry.by?.name || 'System'}</p>
              <p>{formatDate(entry.date)}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const LeaveManagement = () => {
  const { user } = useAuth();
  const minimumLeaveDate = buildMinimumLeaveDate();
  const calendarStart = buildDateValue();
  const isManagerView = ['boss', 'manager'].includes(user?.role);
  const canApplyLeave = ['manager', 'employee'].includes(user?.role);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [updatingId, setUpdatingId] = useState('');
  const [editingLeaveId, setEditingLeaveId] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [cancellationTarget, setCancellationTarget] = useState(null);
  const [reviewTarget, setReviewTarget] = useState(null);
  const [balances, setBalances] = useState({
    casual: user?.leaveBalance?.casual ?? user?.casualLeaves ?? 0,
    sick: user?.leaveBalance?.sick ?? user?.sickLeaves ?? 0,
    unpaid: user?.leaveBalance?.unpaid ?? 0
  });
  const [myLeaves, setMyLeaves] = useState([]);
  const [teamLeaves, setTeamLeaves] = useState([]);
  const [calendarDays, setCalendarDays] = useState([]);
  const [calendarRange, setCalendarRange] = useState({
    fromDate: calendarStart,
    toDate: buildCalendarEndDate(calendarStart)
  });
  const [form, setForm] = useState({
    fromDate: minimumLeaveDate,
    toDate: minimumLeaveDate,
    type: 'casual',
    isHalfDay: false,
    reason: ''
  });

  const requestedDayCount = calculateRequestedDays(form.fromDate, form.toDate, form.isHalfDay);

  const loadData = async () => {
    try {
      setLoading(true);
      const [myResponse, teamResponse, calendarResponse] = await Promise.all([
        canApplyLeave
          ? leaveAPI.getMyLeaves()
          : Promise.resolve({ data: { balances: { casual: 0, sick: 0, unpaid: 0 }, leaves: [] } }),
        isManagerView
          ? leaveAPI.getTeamLeaves()
          : Promise.resolve({ data: { leaves: [] } }),
        isManagerView
          ? leaveAPI.getCalendar(calendarRange)
          : Promise.resolve({ data: { calendar: [] } })
      ]);

      setBalances(myResponse.data.balances || { casual: 0, sick: 0, unpaid: 0 });
      setMyLeaves(myResponse.data.leaves || []);
      setTeamLeaves(teamResponse.data.leaves || []);
      setCalendarDays(calendarResponse.data.calendar || []);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load leave data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.mode === 'organization') {
      loadData();
    } else {
      setLoading(false);
    }
  }, [user?.mode, user?.role, calendarRange.fromDate, calendarRange.toDate]);

  const resetForm = () => {
    setEditingLeaveId('');
    setForm({
      fromDate: minimumLeaveDate,
      toDate: minimumLeaveDate,
      type: 'casual',
      isHalfDay: false,
      reason: ''
    });
  };

  const handleChange = (field, value) => {
    setForm((current) => {
      const next = { ...current, [field]: value };
      if (field === 'fromDate' && current.isHalfDay) next.toDate = value;
      if (field === 'isHalfDay' && value) next.toDate = next.fromDate;
      return next;
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    try {
      setSubmitting(true);
      if (editingLeaveId) {
        await leaveAPI.update(editingLeaveId, form);
        toast.success('Leave request updated');
      } else {
        await leaveAPI.apply(form);
        toast.success('Leave request submitted');
      }
      resetForm();
      await loadData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to save leave');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditLeave = (leave) => {
    setEditingLeaveId(leave._id);
    setForm({
      fromDate: leave.fromDate?.slice(0, 10) || minimumLeaveDate,
      toDate: leave.toDate?.slice(0, 10) || minimumLeaveDate,
      type: leave.type,
      isHalfDay: Boolean(leave.isHalfDay),
      reason: leave.reason || ''
    });
  };

  const handleDeleteLeave = async (leaveId) => {
    try {
      setUpdatingId(leaveId);
      await leaveAPI.delete(leaveId);
      toast.success('Leave request deleted');
      if (editingLeaveId === leaveId) resetForm();
      await loadData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to delete leave');
    } finally {
      setUpdatingId('');
      setDeleteTarget(null);
    }
  };

  const handleCancellationNotice = async (leaveId, reason) => {
    try {
      setUpdatingId(leaveId);
      await leaveAPI.requestCancellation(leaveId, reason.trim());
      toast.success('Cancellation notice sent');
      await loadData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to send cancellation notice');
    } finally {
      setUpdatingId('');
      setCancellationTarget(null);
    }
  };

  const handleDecision = async (leaveId, status) => {
    try {
      setUpdatingId(leaveId);
      await leaveAPI.updateStatus(leaveId, status);
      toast.success(`Leave ${status}`);
      await loadData();
    } catch (error) {
      toast.error(error.response?.data?.message || `Failed to ${status} leave`);
    } finally {
      setUpdatingId('');
    }
  };

  const handleCancellationReview = async (leaveId, status) => {
    try {
      setUpdatingId(leaveId);
      await leaveAPI.updateCancellationStatus(leaveId, status);
      toast.success(status === 'approved' ? 'Cancellation approved' : 'Cancellation rejected');
      await loadData();
    } catch (error) {
      toast.error(error.response?.data?.message || `Failed to ${status} cancellation`);
    } finally {
      setUpdatingId('');
      setReviewTarget(null);
    }
  };

  if (user?.mode !== 'organization') {
    return <div className="card text-center py-12 text-dark-500">Leave management is available only for organization users.</div>;
  }

  if (loading) {
    return <div className="flex items-center justify-center h-64"><LoadingSpinner size="lg" /></div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-dark-800">Leave Management</h1>
        <p className="mt-1 text-dark-500">
          {canApplyLeave
            ? 'Apply for leave, track approvals, and monitor your leave balance in one place.'
            : 'Review team leave requests, balances, and calendar coverage in one place.'}
        </p>
      </div>

      {canApplyLeave && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <LeaveBalanceCard label="Casual Leaves" value={balances.casual ?? 0} tone="border-cyan-500/20 bg-cyan-500/10 text-cyan-300" hint="Paid casual leave remaining" />
            <LeaveBalanceCard label="Sick Leaves" value={balances.sick ?? 0} tone="border-green-500/20 bg-green-500/10 text-green-300" hint="Paid sick leave remaining" />
            <LeaveBalanceCard label="Unpaid Leaves" value={balances.unpaid ?? 0} tone="border-yellow-500/20 bg-yellow-500/10 text-yellow-300" hint="Approved unpaid leave days used" />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-[1.05fr_1.4fr] gap-6">
            <form className="card space-y-5" onSubmit={handleSubmit}>
              <div>
                <h2 className="text-lg font-semibold text-dark-800">Apply Leave</h2>
                <p className="mt-1 text-sm text-dark-500">
                  {editingLeaveId ? 'Update your pending leave request.' : 'Send a leave request for approval at least 2 days in advance.'}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-dark-500 mb-2">From Date</label>
                  <input type="date" value={form.fromDate} onChange={(event) => handleChange('fromDate', event.target.value)} className="input" min={minimumLeaveDate} required />
                </div>
                <div>
                  <label className="block text-sm text-dark-500 mb-2">To Date</label>
                  <input type="date" value={form.toDate} onChange={(event) => handleChange('toDate', event.target.value)} className="input" min={form.fromDate || minimumLeaveDate} disabled={form.isHalfDay} required />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-dark-300 bg-dark-100/60 p-3">
                <div>
                  <p className="text-sm font-medium text-dark-800">Half Day</p>
                  <p className="text-xs text-dark-500">Counts as 0.5 day and applies to a single date.</p>
                </div>
                <label className="inline-flex items-center gap-2 text-sm text-dark-700">
                  <input type="checkbox" checked={form.isHalfDay} onChange={(event) => handleChange('isHalfDay', event.target.checked)} />
                  Enable
                </label>
              </div>

              <div>
                <label className="block text-sm text-dark-500 mb-2">Leave Type</label>
                <select value={form.type} onChange={(event) => handleChange('type', event.target.value)} className="input">
                  <option value="casual">Casual Leave</option>
                  <option value="sick">Sick Leave</option>
                  <option value="unpaid">Unpaid Leave</option>
                </select>
              </div>

              <div className="rounded-lg border border-dark-300 bg-dark-100/60 p-3">
                <p className="text-sm text-dark-500">Requested Duration</p>
                <p className="mt-1 text-lg font-semibold text-dark-800">{requestedDayCount} day{requestedDayCount !== 1 ? 's' : ''}</p>
                <p className="mt-1 text-xs text-dark-500">Maximum 30 days per request. If paid balance is low, approval automatically shifts the request to unpaid leave.</p>
              </div>

              <div>
                <label className="block text-sm text-dark-500 mb-2">Reason</label>
                <textarea value={form.reason} onChange={(event) => handleChange('reason', event.target.value)} className="input min-h-[140px]" placeholder="Describe why you are requesting leave" maxLength={500} />
              </div>

              <div className="flex justify-end gap-2">
                {editingLeaveId && <button type="button" className="btn btn-secondary" onClick={resetForm}>Cancel Edit</button>}
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Saving...' : editingLeaveId ? 'Update Leave' : 'Apply Leave'}
                </button>
              </div>
            </form>

            <div className="card space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-dark-800">My Leaves</h2>
                <p className="mt-1 text-sm text-dark-500">Your recent leave requests, logs, and current statuses.</p>
              </div>

              {myLeaves.length === 0 ? (
                <p className="text-sm text-dark-500">No leave requests yet.</p>
              ) : myLeaves.map((leave) => (
                <div key={leave._id} className="rounded-xl border border-dark-300 bg-dark-200/50 p-4">
                  <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                    <div>
                      <div className="flex flex-wrap gap-2">
                        <Badge value={leave.type} classes={typeClasses[leave.type]} />
                        <Badge value={leave.status} classes={statusClasses[leave.status]} />
                        {leave.cancellationRequested && leave.cancellationStatus !== 'none' && (
                          <Badge value={`cancel ${leave.cancellationStatus}`} classes={cancellationClasses[leave.cancellationStatus] || cancellationClasses.pending} />
                        )}
                        {leave.isHalfDay && <span className="inline-flex items-center rounded-full border border-indigo-500/20 bg-indigo-500/10 px-2.5 py-1 text-xs font-medium text-indigo-300">Half Day</span>}
                      </div>
                      <p className="mt-3 text-dark-800">{formatDate(leave.fromDate)} to {formatDate(leave.toDate)}</p>
                      <p className="mt-1 text-sm text-dark-500">{leave.dayCount} day{leave.dayCount !== 1 ? 's' : ''} • Updated by {leave.approvedBy?.name || '-'}</p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {leave.status === 'pending' && (
                        <>
                          <button type="button" className="btn btn-secondary" onClick={() => handleEditLeave(leave)} disabled={updatingId === leave._id}>Edit</button>
                          <button type="button" className="btn btn-secondary" onClick={() => setDeleteTarget(leave._id)} disabled={updatingId === leave._id}>Delete</button>
                        </>
                      )}
                      {leave.status === 'approved' && !leave.cancellationRequested && (
                        <button type="button" className="btn btn-secondary" onClick={() => setCancellationTarget(leave._id)} disabled={updatingId === leave._id}>Delete With Notice</button>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 rounded-lg bg-dark-100/60 p-3">
                    <p className="text-sm text-dark-500">Reason</p>
                    <p className="mt-1 text-sm text-dark-700">{leave.reason || 'No reason provided'}</p>
                    {leave.cancellationReason ? <p className="mt-2 text-xs text-yellow-300">Cancellation notice: {leave.cancellationReason}</p> : null}
                  </div>

                  <LeaveHistory history={leave.history} />
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {isManagerView && (
        <>
          <div className="card">
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-dark-800">Team Leave Calendar</h2>
                <p className="mt-1 text-sm text-dark-500">See who is on leave across your visible team for the selected range.</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-dark-500 mb-1">From</label>
                  <input type="date" value={calendarRange.fromDate} onChange={(event) => setCalendarRange((current) => ({ ...current, fromDate: event.target.value }))} className="input" />
                </div>
                <div>
                  <label className="block text-xs text-dark-500 mb-1">To</label>
                  <input type="date" value={calendarRange.toDate} onChange={(event) => setCalendarRange((current) => ({ ...current, toDate: event.target.value }))} className="input" />
                </div>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {calendarDays.length === 0 ? (
                <p className="text-sm text-dark-500">No leave activity found for this range.</p>
              ) : calendarDays.map((day) => (
                <div key={day.date} className="rounded-xl border border-dark-300 bg-dark-200/50 p-4">
                  <p className="font-semibold text-dark-800">{formatDate(day.date)}</p>
                  {day.items.length === 0 ? (
                    <p className="mt-2 text-sm text-dark-500">No team members on leave.</p>
                  ) : (
                    <div className="mt-3 space-y-2">
                      {day.items.map((item) => (
                        <div key={`${day.date}-${item._id}-${item.user?._id}`} className="rounded-lg bg-dark-100/60 p-3">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm text-dark-800">{item.user?.name}</p>
                            <div className="flex gap-2">
                              <Badge value={item.type} classes={typeClasses[item.type]} />
                              <Badge value={item.status} classes={statusClasses[item.status]} />
                            </div>
                          </div>
                          <p className="mt-1 text-xs text-dark-500">{item.user?.jobTitle || 'Team Member'}{item.isHalfDay ? ' • Half Day' : ''}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="card space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-dark-800">Team Leave Requests</h2>
              <p className="mt-1 text-sm text-dark-500">Approve or reject leave requests from your visible team.</p>
            </div>

            {teamLeaves.length === 0 ? (
              <p className="text-sm text-dark-500">No leave requests available.</p>
            ) : teamLeaves.map((leave) => {
              const avatarUrl = getUserAvatarUrl(leave.userId?.avatar);
              const isPending = leave.status === 'pending';
              const hasPendingCancellation = leave.cancellationRequested && leave.cancellationStatus === 'pending';

              return (
                <div key={leave._id} className="rounded-xl border border-dark-300 bg-dark-200/50 p-4">
                  <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                    <div className="flex items-start gap-3">
                      {avatarUrl ? (
                        <img src={avatarUrl} alt={leave.userId?.name || 'Profile'} className="w-12 h-12 rounded-full object-cover border border-dark-300" />
                      ) : (
                        <div className={`w-12 h-12 rounded-full flex items-center justify-center text-white text-sm font-semibold ${getAvatarColor(leave.userId?.name)}`}>
                          {getInitials(leave.userId?.name)}
                        </div>
                      )}
                      <div>
                        <p className="text-base font-semibold text-dark-800">{leave.userId?.name}</p>
                        <p className="text-sm text-dark-500">{leave.userId?.jobTitle || 'Team Member'}</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          <Badge value={leave.type} classes={typeClasses[leave.type]} />
                          <Badge value={leave.status} classes={statusClasses[leave.status]} />
                          {leave.cancellationRequested && leave.cancellationStatus !== 'none' && (
                            <Badge value={`cancel ${leave.cancellationStatus}`} classes={cancellationClasses[leave.cancellationStatus] || cancellationClasses.pending} />
                          )}
                          {leave.isHalfDay && <span className="inline-flex items-center rounded-full border border-indigo-500/20 bg-indigo-500/10 px-2.5 py-1 text-xs font-medium text-indigo-300">Half Day</span>}
                        </div>
                      </div>
                    </div>

                    {isPending && (
                      <div className="flex gap-2">
                        <button type="button" className="btn btn-secondary" onClick={() => handleDecision(leave._id, 'rejected')} disabled={updatingId === leave._id}>Reject</button>
                        <button type="button" className="btn btn-primary" onClick={() => handleDecision(leave._id, 'approved')} disabled={updatingId === leave._id}>{updatingId === leave._id ? 'Saving...' : 'Approve'}</button>
                      </div>
                    )}

                    {hasPendingCancellation && (
                      <div className="flex gap-2">
                        <button type="button" className="btn btn-secondary" onClick={() => setReviewTarget({ leaveId: leave._id, status: 'rejected' })} disabled={updatingId === leave._id}>Reject Cancel</button>
                        <button type="button" className="btn btn-primary" onClick={() => setReviewTarget({ leaveId: leave._id, status: 'approved' })} disabled={updatingId === leave._id}>{updatingId === leave._id ? 'Saving...' : 'Approve Cancel'}</button>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 grid grid-cols-1 md:grid-cols-4 gap-3 text-sm">
                    <div className="rounded-lg bg-dark-100/60 p-3"><p className="text-dark-500">From</p><p className="mt-1 text-dark-800">{formatDate(leave.fromDate)}</p></div>
                    <div className="rounded-lg bg-dark-100/60 p-3"><p className="text-dark-500">To</p><p className="mt-1 text-dark-800">{formatDate(leave.toDate)}</p></div>
                    <div className="rounded-lg bg-dark-100/60 p-3"><p className="text-dark-500">Days</p><p className="mt-1 text-dark-800">{leave.dayCount}</p></div>
                    <div className="rounded-lg bg-dark-100/60 p-3"><p className="text-dark-500">Updated By</p><p className="mt-1 text-dark-800">{leave.approvedBy?.name || '-'}</p></div>
                  </div>

                  <div className="mt-3 rounded-lg bg-dark-100/60 p-3">
                    <p className="text-sm text-dark-500">Reason</p>
                    <p className="mt-1 text-sm text-dark-700">{leave.reason || 'No reason provided'}</p>
                  </div>

                  {leave.cancellationRequested && (
                    <div className="mt-3 rounded-lg border border-yellow-500/20 bg-yellow-500/10 p-3">
                      <p className="text-sm text-yellow-300">Cancellation Notice</p>
                      <p className="mt-1 text-sm text-dark-700">{leave.cancellationReason}</p>
                      {leave.cancellationActionBy?.name && leave.cancellationStatus !== 'pending' && <p className="mt-2 text-xs text-dark-500">Reviewed by {leave.cancellationActionBy.name}</p>}
                    </div>
                  )}

                  <LeaveHistory history={leave.history} />
                </div>
              );
            })}
          </div>
        </>
      )}

      <ActionDialog open={!!deleteTarget} title="Delete Leave Request" message="Delete this pending leave request?" confirmLabel="Delete" confirmVariant="danger" loading={updatingId === deleteTarget} onCancel={() => setDeleteTarget(null)} onConfirm={() => handleDeleteLeave(deleteTarget)} />
      <ActionDialog open={!!cancellationTarget} title="Cancellation Notice" message="Send a notice to upper management before deleting this approved leave." confirmLabel="Send Notice" requireText textLabel="Notice Reason" textPlaceholder="Explain why this approved leave should be cancelled" loading={updatingId === cancellationTarget} onCancel={() => setCancellationTarget(null)} onConfirm={(value) => handleCancellationNotice(cancellationTarget, value)} />
      <ActionDialog open={!!reviewTarget} title={reviewTarget?.status === 'approved' ? 'Approve Cancellation' : 'Reject Cancellation'} message={reviewTarget?.status === 'approved' ? 'Approve this cancellation request? The leave will be marked cancelled and any deducted leave balance will be restored.' : 'Reject this cancellation request and keep the original approved leave in place?'} confirmLabel={reviewTarget?.status === 'approved' ? 'Approve Cancel' : 'Reject Cancel'} confirmVariant={reviewTarget?.status === 'approved' ? 'primary' : 'danger'} loading={updatingId === reviewTarget?.leaveId} onCancel={() => setReviewTarget(null)} onConfirm={() => handleCancellationReview(reviewTarget.leaveId, reviewTarget.status)} />
    </div>
  );
};

export default LeaveManagement;
