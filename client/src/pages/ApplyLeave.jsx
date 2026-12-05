import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { leaveAPI } from '../utils/api';

const buildDateValue = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

const isLateLeave = (fromDate) => {
  if (!fromDate) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const selected = new Date(fromDate);
  selected.setHours(0, 0, 0, 0);
  return selected <= today;
};

const LeaveBalanceCard = ({ label, value, tone }) => (
  <div className={`rounded-xl border p-4 ${tone}`}>
    <p className="text-sm">{label}</p>
    <p className="mt-2 text-2xl font-semibold">{value}</p>
  </div>
);

const ApplyLeave = () => {
  const { user } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    fromDate: buildDateValue(),
    toDate: buildDateValue(),
    type: 'casual',
    reason: ''
  });

  const handleChange = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const late = isLateLeave(form.fromDate);

    if (late && !form.reason.trim()) {
      toast.error('Reason is required for late leave.');
      return;
    }

    try {
      setSubmitting(true);
      await leaveAPI.apply(form);
      toast.success('Leave request submitted');
      setForm((current) => ({ ...current, reason: '' }));
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to apply for leave');
    } finally {
      setSubmitting(false);
    }
  };

  if (user?.mode !== 'organization') {
    return (
      <div className="card text-center py-12 text-dark-500">
        Leave management is available only for organization users.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-dark-800">Apply Leave</h1>
        <p className="mt-1 text-dark-500">Submit a leave request and track your remaining balance.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <LeaveBalanceCard label="Casual Leaves" value={user?.casualLeaves ?? 0} tone="border-cyan-500/20 bg-cyan-500/10 text-cyan-300" />
        <LeaveBalanceCard label="Sick Leaves" value={user?.sickLeaves ?? 0} tone="border-green-500/20 bg-green-500/10 text-green-300" />
        <LeaveBalanceCard label="Unpaid Leave" value="Allowed" tone="border-yellow-500/20 bg-yellow-500/10 text-yellow-300" />
      </div>

      <form className="card space-y-5" onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm text-dark-500 mb-2">From Date</label>
            <input
              type="date"
              value={form.fromDate}
              onChange={(event) => handleChange('fromDate', event.target.value)}
              className="input"
              required
            />
          </div>
          <div>
            <label className="block text-sm text-dark-500 mb-2">To Date</label>
            <input
              type="date"
              value={form.toDate}
              onChange={(event) => handleChange('toDate', event.target.value)}
              className="input"
              required
            />
          </div>
        </div>

        {isLateLeave(form.fromDate) && (
          <div className="flex items-start gap-2 rounded-lg border border-yellow-500/30 bg-yellow-500/10 px-4 py-3 text-sm text-yellow-300">
            <span className="mt-0.5">⚠</span>
            <span>This will be marked as a <strong>late leave</strong> and a penalty of ₹100 may be applied upon approval.</span>
          </div>
        )}

        <div>
          <label className="block text-sm text-dark-500 mb-2">Leave Type</label>
          <select
            value={form.type}
            onChange={(event) => handleChange('type', event.target.value)}
            className="input"
          >
            <option value="casual">Casual Leave</option>
            <option value="sick">Sick Leave</option>
            <option value="unpaid">Unpaid Leave</option>
          </select>
        </div>

        <div>
          <label className="block text-sm text-dark-500 mb-2">
            Reason
            {isLateLeave(form.fromDate) && (
              <span className="ml-1 text-yellow-400">* required for late leave</span>
            )}
          </label>
          <textarea
            value={form.reason}
            onChange={(event) => handleChange('reason', event.target.value)}
            className="input min-h-[140px]"
            placeholder="Describe why you are requesting leave"
            maxLength={500}
            required={isLateLeave(form.fromDate)}
          />
        </div>

        <div className="flex justify-end">
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Submitting...' : 'Apply Leave'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default ApplyLeave;
