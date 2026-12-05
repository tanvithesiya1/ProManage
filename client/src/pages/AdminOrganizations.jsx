import React, { useEffect, useMemo, useState } from 'react';
import { Building2, ChevronDown, ChevronUp, Mail, Phone, Shield, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { userAPI } from '../utils/api';
import { formatDate, formatRole, getAvatarColor, getInitials, getUserAvatarUrl } from '../utils/helpers';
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

const AdminOrganizations = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [organizations, setOrganizations] = useState([]);
  const [expandedOrganizationId, setExpandedOrganizationId] = useState(null);

  useEffect(() => {
    const loadDirectory = async () => {
      try {
        setLoading(true);
        const response = await userAPI.getAdminDirectory();
        setOrganizations(response.data.organizations || []);
      } catch (error) {
        const message = error.response?.data?.message || 'Failed to load organizations';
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

  const filteredOrganizations = useMemo(() => {
    if (!query) return organizations;
    return organizations.filter((organization) => {
      const boss = organization.boss || {};
      return (
        organization.name.toLowerCase().includes(query) ||
        String(boss.name || '').toLowerCase().includes(query) ||
        String(boss.email || '').toLowerCase().includes(query)
      );
    });
  }, [organizations, query]);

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
          <h1 className="text-2xl font-bold text-dark-800">Organizations</h1>
          <p className="text-dark-500 mt-1">Manage and review organization accounts only.</p>
        </div>
        <div className="text-sm text-dark-500">
          {filteredOrganizations.length} organization{filteredOrganizations.length !== 1 ? 's' : ''}
        </div>
      </div>

      <div className="card">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm font-medium text-dark-700">Search Organizations</p>
            <p className="text-xs text-dark-500 mt-1">Search by organization name, boss name, or boss email.</p>
          </div>
          <input
            type="text"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Search organizations or bosses..."
            className="input md:w-96"
          />
        </div>
      </div>

      {filteredOrganizations.length === 0 ? (
        <div className="card text-center py-12 text-dark-500">No organizations found.</div>
      ) : (
        <div className="space-y-4">
          {filteredOrganizations.map((organization) => (
            <div key={organization._id} className="card">
              <button
                type="button"
                className="w-full flex items-center justify-between text-left"
                onClick={() => setExpandedOrganizationId((current) => current === organization._id ? null : organization._id)}
              >
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-primary-500/15 text-primary-400 flex items-center justify-center">
                    <Building2 className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-xl font-semibold text-dark-800">{organization.name}</h2>
                    <p className="text-sm text-dark-500">
                      {organization.stats?.totalMembers ?? 0} member{(organization.stats?.totalMembers ?? 0) !== 1 ? 's' : ''}
                    </p>
                  </div>
                </div>
                {expandedOrganizationId === organization._id ? (
                  <ChevronUp className="w-5 h-5 text-dark-500" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-dark-500" />
                )}
              </button>

              {expandedOrganizationId === organization._id && (
                <div className="mt-5 space-y-5 border-t border-dark-300 pt-5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="rounded-lg bg-dark-200 border border-dark-300 p-3">
                      <p className="text-xs text-dark-500 uppercase tracking-wide">Created</p>
                      <p className="text-base font-semibold text-dark-800 mt-1">{formatDate(organization.createdAt)}</p>
                    </div>
                    <div className="rounded-lg bg-dark-200 border border-dark-300 p-3">
                      <p className="text-xs text-dark-500 uppercase tracking-wide">Managers</p>
                      <p className="text-base font-semibold text-dark-800 mt-1">{organization.stats?.managers ?? 0}</p>
                    </div>
                    <div className="rounded-lg bg-dark-200 border border-dark-300 p-3">
                      <p className="text-xs text-dark-500 uppercase tracking-wide">Employees</p>
                      <p className="text-base font-semibold text-dark-800 mt-1">{organization.stats?.employees ?? 0}</p>
                    </div>
                  </div>

                  <div className="rounded-xl border border-dark-300 bg-dark-200 p-4">
                    <p className="text-sm font-medium text-dark-500 mb-3">Boss Information</p>
                    {organization.boss ? (
                      <div className="space-y-3">
                        <div className="flex items-center gap-3">
                          <Avatar user={organization.boss} />
                          <div>
                            <p className="font-semibold text-dark-800">{organization.boss.name}</p>
                            <p className="text-sm text-dark-500">{organization.boss.jobTitle || 'Boss'}</p>
                            <p className="text-xs text-primary-400 mt-1">{formatRole(organization.boss.role)}</p>
                          </div>
                        </div>
                        <div className="space-y-2 text-sm text-dark-600">
                          <div className="flex items-center gap-2">
                            <Mail className="w-4 h-4 text-dark-500" />
                            <span>{organization.boss.email}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Phone className="w-4 h-4 text-dark-500" />
                            <span>{organization.boss.mobile || 'No mobile number'}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <UserIcon className="w-4 h-4 text-dark-500" />
                            <span>{organization.boss.isVerified ? 'Verified account' : 'Not verified'}</span>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-dark-500">No boss information available.</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AdminOrganizations;
