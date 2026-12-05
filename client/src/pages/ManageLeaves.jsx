import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import LoadingSpinner from '../components/LoadingSpinner';
import { leaveAPI } from '../utils/api';
import { formatDate, getAvatarColor, getInitials, getUserAvatarUrl } from '../utils/helpers';
import { useAuth } from '../context/AuthContext';

const statusClasses = {
  pending: 'bg-yellow-500/15 text-yellow-300 border-yellow-500/20',
  approved: 'bg-green-500/15 text-green-300 border-green-500/20',
  rejected: 'bg-red-500/15 text-red-300 border-red-500/20'
};

const typeClasses = {
  casual: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/20',
  sick: 'bg-green-500/15 text-green-300 border-green-500/20',
  unpaid: 'bg-orange-500/15 text-orange-300 border-orange-500/20'
};

const Badge = ({ value, classes }) => (
  <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium capitalize ${classes}`}>
    {value}
  </span>
);

const ManageLeaves = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState('');
  const [leaves, setLeaves] = useState([]);

  const loadLeaves = async () => {
    try {
      setLoading(true);
      const response = await leaveAPI.getTeamLeaves();
      setLeaves(response.data.leaves || []);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load team leaves');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLeaves();
  }, []);

  const handleDecision = async (leaveId, status) => {
    try {
      setUpdatingId(leaveId);
      const response = await leaveAPI.updateStatus(leaveId, status);
      setLeaves((current) => current.map((leave) => (
        leave._id === leaveId ? response.data.leave : leave
      )));
      toast.success(`Leave ${status}`);
    } catch (error) {
      toast.error(error.response?.data?.message || `Failed to ${status} leave`);
    } finally {
      setUpdatingId('');
    }
  };

  if (!['boss', 'manager'].includes(user?.role)) {
    return (
      <div className="card text-center py-12 text-dark-500">
        Only managers and bosses can manage leave requests.
      </div>
    );
  }

  if (loading) {
    return <div className="flex items-center justify-center h-64"><LoadingSpinner size="lg" /></div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-dark-800">Manage Leaves</h1>
        <p className="mt-1 text-dark-500">Approve or reject leave requests from your visible team.</p>
      </div>

      <div className="card">
        {leaves.length === 0 ? (
          <p className="text-sm text-dark-500">No leave requests available.</p>
        ) : (
          <div className="space-y-4">
            {leaves.map((leave) => {
              const avatarUrl = getUserAvatarUrl(leave.userId?.avatar);
              const isPending = leave.status === 'pending';

              return (
                <div key={leave._id} className="rounded-xl border border-dark-300 bg-dark-200/50 p-4">
                  <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                    <div className="flex items-start gap-3">
                      {avatarUrl ? (
                        <img
                          src={avatarUrl}
                          alt={leave.userId?.name || 'Profile'}
                          className="w-12 h-12 rounded-full object-cover border border-dark-300"
                        />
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
                          {leave.isLate && (
                            <span className="inline-flex items-center rounded-full border border-yellow-500/30 bg-yellow-500/10 px-2.5 py-1 text-xs font-medium text-yellow-300">
                              Late Request
                            </span>
                          )}
                          {leave.penaltyApplied && (
                            <span className="inline-flex items-center rounded-full border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-xs font-medium text-red-300">
                              Penalty −₹100
                            </span>
                          )}
                          {leave.unpaidDeduction > 0 && (
                            <span className="inline-flex items-center rounded-full border border-orange-500/30 bg-orange-500/10 px-2.5 py-1 text-xs font-medium text-orange-300">
                              Unpaid −₹{leave.unpaidDeduction}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {isPending && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={() => handleDecision(leave._id, 'rejected')}
                          disabled={updatingId === leave._id}
                        >
                          Reject
                        </button>
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => handleDecision(leave._id, 'approved')}
                          disabled={updatingId === leave._id}
                        >
                          {updatingId === leave._id ? 'Saving...' : 'Approve'}
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 grid grid-cols-1 md:grid-cols-4 gap-3 text-sm">
                    <div className="rounded-lg bg-dark-100/60 p-3">
                      <p className="text-dark-500">From</p>
                      <p className="mt-1 text-dark-800">{formatDate(leave.fromDate)}</p>
                    </div>
                    <div className="rounded-lg bg-dark-100/60 p-3">
                      <p className="text-dark-500">To</p>
                      <p className="mt-1 text-dark-800">{formatDate(leave.toDate)}</p>
                    </div>
                    <div className="rounded-lg bg-dark-100/60 p-3">
                      <p className="text-dark-500">Days</p>
                      <p className="mt-1 text-dark-800">{leave.dayCount}</p>
                    </div>
                    <div className="rounded-lg bg-dark-100/60 p-3">
                      <p className="text-dark-500">Updated By</p>
                      <p className="mt-1 text-dark-800">{leave.approvedBy?.name || '-'}</p>
                    </div>
                  </div>

                  <div className="mt-3 rounded-lg bg-dark-100/60 p-3">
                    <p className="text-sm text-dark-500">Reason</p>
                    <p className="mt-1 text-sm text-dark-700">{leave.reason || 'No reason provided'}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default ManageLeaves;
