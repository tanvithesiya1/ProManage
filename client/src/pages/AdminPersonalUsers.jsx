import React, { useEffect, useMemo, useState } from 'react';
import { Mail, Phone, Shield, User as UserIcon, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { userAPI } from '../utils/api';
import { formatDate, getAvatarColor, getInitials, getUserAvatarUrl } from '../utils/helpers';
import LoadingSpinner from '../components/LoadingSpinner';
import toast from 'react-hot-toast';

const Avatar = ({ user }) => {
  const avatarUrl = getUserAvatarUrl(user?.avatar);

  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={user?.name || 'Profile'}
        className="w-12 h-12 rounded-full object-cover border border-dark-300"
      />
    );
  }

  return (
    <div className={`w-12 h-12 rounded-full flex items-center justify-center text-white text-sm font-semibold ${getAvatarColor(user?.name)}`}>
      {getInitials(user?.name)}
    </div>
  );
};

const AdminPersonalUsers = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [personalUsers, setPersonalUsers] = useState([]);
  const [expandedPersonalUserId, setExpandedPersonalUserId] = useState(null);

  useEffect(() => {
    const loadDirectory = async () => {
      try {
        setLoading(true);
        const response = await userAPI.getAdminDirectory();
        setPersonalUsers(response.data.personalUsers || []);
      } catch (error) {
        const message = error.response?.data?.message || 'Failed to load personal users';
        toast.error(message);
      } finally {
        setLoading(false);
      }
    };

    if (user?.role === 'admin') {
      loadDirectory();
    } else {
      setLoading(false);
    }
  }, [user?.role]);

  const query = searchTerm.trim().toLowerCase();

  const filteredPersonalUsers = useMemo(() => {
    if (!query) return personalUsers;
    return personalUsers.filter((targetUser) =>
      targetUser.name.toLowerCase().includes(query) ||
      targetUser.email.toLowerCase().includes(query) ||
      String(targetUser.mobile || '').toLowerCase().includes(query)
    );
  }, [personalUsers, query]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (user?.role !== 'admin') {
    return (
      <div className="text-center py-12">
        <Shield className="w-16 h-16 text-red-400 mx-auto mb-4" />
        <h3 className="text-lg font-medium text-dark-600 mb-2">Access Denied</h3>
        <p className="text-dark-500">Only admin can access this page.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-dark-800">Personal Users</h1>
          <p className="text-dark-500 mt-1">Accounts that are not part of any organization.</p>
        </div>
        <div className="text-sm text-dark-500">
          {filteredPersonalUsers.length} personal user{filteredPersonalUsers.length !== 1 ? 's' : ''}
        </div>
      </div>

      <div className="card">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm font-medium text-dark-700">Search Personal Users</p>
            <p className="text-xs text-dark-500 mt-1">Search by name, email, or mobile number.</p>
          </div>
          <input
            type="text"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Search personal users..."
            className="input md:w-96"
          />
        </div>
      </div>

      {filteredPersonalUsers.length === 0 ? (
        <div className="card text-center py-12 text-dark-500">No personal users found.</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredPersonalUsers.map((targetUser) => (
            <div key={targetUser._id} className="card">
              <button
                type="button"
                className="w-full text-left"
                onClick={() => setExpandedPersonalUserId((current) => current === targetUser._id ? null : targetUser._id)}
              >
                <div className="flex items-start gap-4">
                  <Avatar user={targetUser} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-lg font-semibold text-dark-800">{targetUser.name}</h3>
                        <p className="text-sm text-dark-500">{targetUser.jobTitle || 'Personal User'}</p>
                      </div>
                      <span className="inline-flex items-center gap-2 rounded-full bg-dark-200 border border-dark-300 px-3 py-1 text-xs text-dark-500">
                        <Users className="w-3.5 h-3.5" />
                        Personal
                      </span>
                    </div>

                    {expandedPersonalUserId === targetUser._id && (
                      <div className="mt-4 space-y-2 text-sm text-dark-600 border-t border-dark-300 pt-4">
                        <div className="flex items-center gap-2">
                          <Mail className="w-4 h-4 text-dark-500" />
                          <span>{targetUser.email}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Phone className="w-4 h-4 text-dark-500" />
                          <span>{targetUser.mobile || 'No mobile number'}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Shield className="w-4 h-4 text-dark-500" />
                          <span>{targetUser.isVerified ? 'Verified account' : 'Not verified'}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <UserIcon className="w-4 h-4 text-dark-500" />
                          <span>Joined {formatDate(targetUser.createdAt)}</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AdminPersonalUsers;
