import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import LoadingSpinner from '../components/LoadingSpinner';
import { leaveAPI } from '../utils/api';
import { formatDate } from '../utils/helpers';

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

const PENALTY_AMOUNT = 100;

const MyLeaves = () => {
  const [loading, setLoading] = useState(true);
  const [balances, setBalances] = useState({ casual: 0, sick: 0 });
  const [leaves, setLeaves] = useState([]);

  useEffect(() => {
    const loadLeaves = async () => {
      try {
        setLoading(true);
        const response = await leaveAPI.getMyLeaves();
        setLeaves(response.data.leaves || []);
        setBalances(response.data.balances || { casual: 0, sick: 0 });
      } catch (error) {
        toast.error(error.response?.data?.message || 'Failed to load leaves');
      } finally {
        setLoading(false);
      }
    };

    loadLeaves();
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center h-64"><LoadingSpinner size="lg" /></div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-dark-800">My Leaves</h1>
        <p className="mt-1 text-dark-500">Review your leave requests and current balance.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/10 p-4">
          <p className="text-sm text-cyan-300">Casual Leaves Left</p>
          <p className="mt-2 text-2xl font-semibold text-cyan-200">{balances.casual ?? 0}</p>
        </div>
        <div className="rounded-xl border border-green-500/20 bg-green-500/10 p-4">
          <p className="text-sm text-green-300">Sick Leaves Left</p>
          <p className="mt-2 text-2xl font-semibold text-green-200">{balances.sick ?? 0}</p>
        </div>
      </div>

      <div className="card">
        {leaves.length === 0 ? (
          <p className="text-sm text-dark-500">No leave requests yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-dark-300 text-dark-500">
                  <th className="py-3 pr-4 text-left">Dates</th>
                  <th className="py-3 pr-4 text-left">Days</th>
                  <th className="py-3 pr-4 text-left">Type</th>
                  <th className="py-3 pr-4 text-left">Reason</th>
                  <th className="py-3 pr-4 text-left">Status</th>
                  <th className="py-3 pr-4 text-left">Flags</th>
                  <th className="py-3 text-left">Updated By</th>
                </tr>
              </thead>
              <tbody>
                {leaves.map((leave) => (
                  <tr key={leave._id} className="border-b border-dark-200">
                    <td className="py-3 pr-4 text-dark-700">
                      {formatDate(leave.fromDate)} to {formatDate(leave.toDate)}
                    </td>
                    <td className="py-3 pr-4 text-dark-500">{leave.dayCount}</td>
                    <td className="py-3 pr-4"><Badge value={leave.type} classes={typeClasses[leave.type]} /></td>
                    <td className="py-3 pr-4 text-dark-500">{leave.reason || 'No reason provided'}</td>
                    <td className="py-3 pr-4"><Badge value={leave.status} classes={statusClasses[leave.status]} /></td>
                    <td className="py-3 pr-4">
                      <div className="flex flex-col gap-1">
                        {leave.isLate && (
                          <span className="inline-flex items-center rounded-full border border-yellow-500/30 bg-yellow-500/10 px-2 py-0.5 text-xs font-medium text-yellow-300">
                            Late Request
                          </span>
                        )}
                        {leave.penaltyApplied && (
                          <span className="inline-flex items-center rounded-full border border-red-500/30 bg-red-500/10 px-2 py-0.5 text-xs font-medium text-red-300">
                            Penalty −₹{PENALTY_AMOUNT}
                          </span>
                        )}
                        {leave.unpaidDeduction > 0 && (
                          <span className="inline-flex items-center rounded-full border border-orange-500/30 bg-orange-500/10 px-2 py-0.5 text-xs font-medium text-orange-300">
                            Unpaid −₹{leave.unpaidDeduction}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 text-dark-500">{leave.approvedBy?.name || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default MyLeaves;
