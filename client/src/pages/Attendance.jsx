import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { UserCheck, UserX, CalendarDays } from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';
import { attendanceAPI } from '../utils/api';
import { getAvatarColor, getInitials, getUserAvatarUrl } from '../utils/helpers';
import { useAuth } from '../context/AuthContext';

const statusClasses = {
  present: 'bg-green-500/15 text-green-300 border-green-500/20',
  absent:  'bg-red-500/15 text-red-300 border-red-500/20',
  leave:   'bg-yellow-500/15 text-yellow-300 border-yellow-500/20',
};

const roleClasses = {
  manager:  'bg-primary-500/15 text-primary-300 border-primary-500/20',
  employee: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/20',
};

const formatTime = (iso) => {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
};

const todayKey = () => new Date().toISOString().slice(0, 10);

const SummaryCard = ({ label, value, icon: Icon, color }) => (
  <div className="card flex items-center gap-4">
    <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${color}`}>
      <Icon className="w-6 h-6" />
    </div>
    <div>
      <p className="text-2xl font-bold text-dark-800">{value}</p>
      <p className="text-sm text-dark-500">{label}</p>
    </div>
  </div>
);

const Attendance = () => {
  const { user } = useAuth();
  const [date, setDate] = useState(todayKey());
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);

  const load = async (d) => {
    try {
      setLoading(true);
      const res = await attendanceAPI.getDaily({ date: d });
      setData(res.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load attendance');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(date); }, [date]);

  if (!['boss', 'manager'].includes(user?.role)) {
    return (
      <div className="card text-center py-12 text-dark-500">
        Only managers and bosses can view attendance.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-dark-800">Attendance</h1>
          <p className="mt-1 text-dark-500">Daily login presence for your team.</p>
        </div>
        <input
          type="date"
          value={date}
          max={todayKey()}
          onChange={(e) => setDate(e.target.value)}
          className="input w-auto"
        />
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <LoadingSpinner size="lg" />
        </div>
      ) : data && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <SummaryCard label="Present" value={data.summary.present} icon={UserCheck} color="bg-green-500/15 text-green-400" />
            <SummaryCard label="Absent"  value={data.summary.absent}  icon={UserX}    color="bg-red-500/15 text-red-400" />
            <SummaryCard label="On Leave" value={data.summary.leave}  icon={CalendarDays} color="bg-yellow-500/15 text-yellow-400" />
          </div>

          <div className="card overflow-x-auto p-0">
            {data.attendance.length === 0 ? (
              <p className="p-6 text-sm text-dark-500">No team members found.</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-dark-300 text-dark-500 text-left">
                    <th className="px-4 py-3 font-medium">Member</th>
                    <th className="px-4 py-3 font-medium">Role</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">First Login</th>
                    <th className="px-4 py-3 font-medium">Last Login</th>
                    <th className="px-4 py-3 font-medium text-center">Logins</th>
                    {user?.role === 'boss' && <th className="px-4 py-3 font-medium">Manager</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-dark-300">
                  {data.attendance.map((row) => {
                    const avatarUrl = getUserAvatarUrl(row.avatar);
                    return (
                      <tr key={row._id} className="hover:bg-dark-200/40 transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            {avatarUrl ? (
                              <img src={avatarUrl} alt={row.name} className="w-8 h-8 rounded-full object-cover border border-dark-300" />
                            ) : (
                              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-semibold ${getAvatarColor(row.name)}`}>
                                {getInitials(row.name)}
                              </div>
                            )}
                            <div>
                              <p className="font-medium text-dark-800">{row.name}</p>
                              <p className="text-xs text-dark-500">{row.jobTitle || row.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium capitalize ${roleClasses[row.role] || ''}`}>
                            {row.role}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium capitalize ${statusClasses[row.status]}`}>
                            {row.status}
                            {row.status === 'leave' && row.leaveType ? ` (${row.leaveType})` : ''}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-dark-600">{formatTime(row.firstLoginAt)}</td>
                        <td className="px-4 py-3 text-dark-600">{formatTime(row.lastLoginAt)}</td>
                        <td className="px-4 py-3 text-center text-dark-600">{row.loginCount || '—'}</td>
                        {user?.role === 'boss' && (
                          <td className="px-4 py-3 text-dark-500">{row.managerName || '—'}</td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default Attendance;
