import React, { useState, useEffect } from 'react';
import { 
  Users as UsersIcon, 
  Trash2, 
  Shield,
  Mail,
  Phone,
  Calendar,
  Briefcase,
  Wallet
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { userAPI } from '../utils/api';
import { getInitials, getAvatarColor, formatRole, formatDate } from '../utils/helpers';
import LoadingSpinner from '../components/LoadingSpinner';
import toast from 'react-hot-toast';
import ActionDialog from '../components/ActionDialog';

const formatCurrency = (amount) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(amount ?? 0);

const UnassignedEmployees = () => {
  const { user } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [showEmployeeModal, setShowEmployeeModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [createForm, setCreateForm] = useState({
    name: '',
    email: '',
    countryCode: '+91',
    mobile: '',
    password: '',
    role: 'employee',
    managerId: '',
    jobTitle: '',
    baseSalary: ''
  });

  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async () => {
    try {
      setLoading(true);
      const response = await userAPI.getOrganizationUsers();
      setUsers(response.data.users);
    } catch (error) {
      console.error('Error loading users:', error);
      toast.error('Failed to load employees');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteUser = async (userId, userName) => {
    try {
      await userAPI.deleteUser(userId);
      setUsers(prev => prev.filter(u => u._id !== userId));
      toast.success('User deactivated successfully');
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to deactivate user';
      toast.error(message);
    } finally {
      setDeleteTarget(null);
    }
  };

  const handleRoleChange = async (userId, newRole) => {
    try {
      await userAPI.updateUserRole(userId, newRole);
      setUsers(prev => prev.map(u =>
        u._id === userId ? { ...u, role: newRole } : u
      ));
      setSelectedEmployee(prev =>
        prev && prev._id === userId ? { ...prev, role: newRole } : prev
      );
      toast.success('User role updated successfully');
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to update user role';
      toast.error(message);
    }
  };

  useEffect(() => {
    setSelectedEmployee(null);
  }, [searchTerm]);

  const handleCreateChange = (field, value) => {
    setCreateForm(prev => {
      if (field === 'role' && value === 'manager') {
        return { ...prev, role: value, managerId: '' };
      }
      return { ...prev, [field]: value };
    });
  };

  const resetCreateForm = () => {
    setCreateForm({
      name: '',
      email: '',
      countryCode: '+91',
      mobile: '',
      password: '',
      role: 'employee',
      managerId: user?.role === 'manager' ? user.id : '',
      jobTitle: '',
      baseSalary: ''
    });
  };

  const handleCreateUser = async () => {
    if (!createForm.name || !createForm.email || !createForm.mobile || !createForm.password) {
      toast.error('Please fill all required fields');
      return;
    }

    const mobile = `${createForm.countryCode}${createForm.mobile}`;

    try {
      setCreateSubmitting(true);
      const payload = {
        name: createForm.name.trim(),
        email: createForm.email.trim(),
        mobile,
        password: createForm.password,
        role: createForm.role,
        managerId: createForm.role === 'employee' ? createForm.managerId : null,
        jobTitle: createForm.jobTitle.trim(),
        baseSalary: createForm.baseSalary
      };
      if (user?.role === 'manager') {
        payload.role = 'employee';
        payload.managerId = user.id;
      }

      const response = await userAPI.createOrganizationUser(payload);
      setUsers(prev => [...prev, response.data.user]);
      toast.success('User created successfully');
      setShowCreateModal(false);
      resetCreateForm();
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to create user';
      toast.error(message);
    } finally {
      setCreateSubmitting(false);
    }
  };

  const handleManagerChange = async (userId, managerId) => {
    try {
      const response = await userAPI.updateUserManager(userId, managerId || null);
      setUsers(prev => prev.map(u =>
        u._id === userId ? { ...u, managerId: response.data.user.managerId } : u
      ));
      toast.success('Manager updated');
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to update manager';
      toast.error(message);
    }
  };

  const getRoleColor = (role) => {
    switch (role) {
      case 'boss':
        return 'text-purple-500 bg-purple-500/10 border-purple-500/20';
      case 'manager':
        return 'text-blue-500 bg-blue-500/10 border-blue-500/20';
      case 'employee':
        return 'text-green-500 bg-green-500/10 border-green-500/20';
      default:
        return 'text-dark-500 bg-dark-500/10 border-dark-500/20';
    }
  };

  const canManageUser = (targetUser) => {
    if (user?.role === 'boss') return targetUser.role !== 'boss';
    return false;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  // Check if user has permission to view this page
  if (user?.role !== 'boss') {
    return (
      <div className="text-center py-12">
        <Shield className="w-16 h-16 text-red-400 mx-auto mb-4" />
        <h3 className="text-lg font-medium text-dark-600 mb-2">Access Denied</h3>
        <p className="text-dark-500">You don&apos;t have permission to view this page.</p>
      </div>
    );
  }

  const normalizedSearch = searchTerm.trim().toLowerCase();
  const matchesSearch = (targetUser) => {
    if (!normalizedSearch) return true;
    return (
      targetUser.name.toLowerCase().includes(normalizedSearch) ||
      targetUser.email.toLowerCase().includes(normalizedSearch) ||
      targetUser.role.toLowerCase().includes(normalizedSearch)
    );
  };

  const baseUsers = users.filter(u => u.role !== 'boss');
  const managers = baseUsers.filter(u => u.role === 'manager');
  const employees = baseUsers.filter(u => u.role === 'employee');

  const managerMap = new Map(managers.map(m => [String(m._id), m]));

  const unassignedEmployees = employees.filter(e =>
    !e.managerId || !managerMap.has(String(e.managerId))
  );

  const visibleEmployees = unassignedEmployees.filter(matchesSearch);

  const memberCount = unassignedEmployees.length;
  const hasSearchResults = visibleEmployees.length > 0;

  const renderUserCard = (targetUser, options = {}) => {
    const { showManagerSelect = false } = options;

    return (
      <div
        key={targetUser._id}
        className="card hover:shadow-md transition-shadow cursor-pointer"
        onClick={(e) => {
          e.stopPropagation();
          if (targetUser.role === 'employee') {
            setSelectedEmployee(targetUser);
            setShowEmployeeModal(true);
          }
        }}
      >
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center space-x-3">
            <div className={`w-12 h-12 rounded-full flex items-center justify-center text-white text-lg font-medium ${getAvatarColor(targetUser.name)}`}>
              {getInitials(targetUser.name)}
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-medium text-dark-800 truncate">{targetUser.name}</h3>
              <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium border ${getRoleColor(targetUser.role)}`}>
                {formatRole(targetUser.role)}
              </span>
            </div>
          </div>

          {canManageUser(targetUser) && (
            <div className="flex items-center space-x-1">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setDeleteTarget({ userId: targetUser._id, userName: targetUser.name });
                }}
                className="p-2 text-dark-500 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-colors"
                title="Deactivate user"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {showManagerSelect && targetUser.role === 'employee' && (
          <div className="mt-3 pt-3 border-t border-dark-300">
            <button
              className="btn btn-secondary w-full"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedEmployee(targetUser);
                setShowEmployeeModal(true);
              }}
            >
              Assign Manager
            </button>
          </div>
        )}

        {targetUser._id === user?.id && (
          <div className="mt-3 pt-3 border-t border-dark-300">
            <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-accent-500/10 text-accent-500 border border-accent-500/20">
              This is you
            </span>
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className="space-y-6"
      onClick={() => {
        setSelectedEmployee(null);
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-dark-800">Unassigned Employees</h1>
          <p className="text-dark-500 mt-1">
            Employees waiting for manager assignment
          </p>
        </div>
        <div className="flex items-center space-x-3">
          <div className="text-sm text-dark-500">
            {memberCount} employee{memberCount !== 1 ? 's' : ''}
          </div>
          {user?.role === 'boss' && (
            <button
              className="btn btn-primary"
              onClick={() => setShowCreateModal(true)}
            >
              Add Employee
            </button>
          )}
        </div>
      </div>

      {/* Search */}
      <div className="card">
        <div className="relative">
          <input
            type="text"
            placeholder="Search unassigned employees by name or email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="input"
          />
        </div>
      </div>

      {/* Unassigned Employees */}
      {unassignedEmployees.length === 0 ? (
        <div className="card text-center py-12">
          <UsersIcon className="w-16 h-16 text-dark-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-dark-600 mb-2">No unassigned employees</h3>
          <p className="text-dark-500">
            {users.length === 0
              ? "No team members found in your organization."
              : "Everyone is assigned to a manager."
            }
          </p>
        </div>
      ) : searchTerm && !hasSearchResults ? (
        <div className="card text-center py-12">
          <UsersIcon className="w-16 h-16 text-dark-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-dark-600 mb-2">No employees found</h3>
          <p className="text-dark-500">No unassigned employees match your search criteria.</p>
        </div>
      ) : (
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-dark-800">Unassigned Employees</h3>
            <span className="text-sm text-dark-500">
              {visibleEmployees.length} employee{visibleEmployees.length !== 1 ? 's' : ''}
            </span>
          </div>
          {visibleEmployees.length === 0 ? (
            <p className="text-sm text-dark-500">No employees to show.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-start">
              {visibleEmployees.map((member) =>
                renderUserCard(member, { showManagerSelect: true })
              )}
            </div>
          )}
        </div>
      )}

      {showEmployeeModal && selectedEmployee && (
        <div className="modal-overlay" onClick={() => setShowEmployeeModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold text-dark-800">
                {selectedEmployee.name}
              </h2>
              <button
                onClick={() => setShowEmployeeModal(false)}
                className="p-2 hover:bg-dark-200 rounded-lg transition-colors"
              >
                x
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm text-dark-600">
              <div className="flex items-center">
                <UsersIcon className="w-4 h-4 mr-2 text-dark-400" />
                <span>{selectedEmployee.name}</span>
              </div>
              <div className="flex items-center">
                <Mail className="w-4 h-4 mr-2 text-dark-400" />
                <span className="truncate">{selectedEmployee.email}</span>
              </div>
              <div className="flex items-center">
                <Phone className="w-4 h-4 mr-2 text-dark-400" />
                <span>{selectedEmployee.mobile}</span>
              </div>
              <div className="flex items-center">
                <Calendar className="w-4 h-4 mr-2 text-dark-400" />
                <span>Joined {formatDate(selectedEmployee.createdAt)}</span>
              </div>
              <div className="flex items-center">
                <Briefcase className="w-4 h-4 mr-2 text-dark-400" />
                <span>{selectedEmployee.jobTitle || 'Team Member'}</span>
              </div>
              <div className="flex items-center">
                <Wallet className="w-4 h-4 mr-2 text-dark-400" />
                <span>Base Salary: {formatCurrency(selectedEmployee.salary?.base ?? 0)}</span>
              </div>
              {selectedEmployee.role === 'employee' && (
                <div className="flex items-center md:col-span-2">
                  <UsersIcon className="w-4 h-4 mr-2 text-dark-400" />
                  <span>Manager: Unassigned</span>
                </div>
              )}
            </div>

            <div className="mt-5 pt-4 border-t border-dark-300">
              <label className="block text-xs font-medium text-dark-500 mb-2">Role</label>
              <div className="grid grid-cols-2 gap-3">
                {['manager', 'employee'].map((roleOption) => {
                  const isSelected = selectedEmployee.role === roleOption;
                  return (
                    <label
                      key={roleOption}
                      className={`flex items-center justify-between gap-2 p-3 rounded-lg border cursor-pointer transition-colors ${
                        isSelected
                          ? 'border-primary-500 bg-primary-500/10'
                          : 'border-dark-300 hover:border-primary-400 hover:bg-primary-500/5'
                      }`}
                    >
                      <div>
                        <div className="text-sm font-medium text-dark-800">{formatRole(roleOption)}</div>
                        <div className="text-xs text-dark-500 mt-1">
                          {roleOption === 'manager'
                            ? 'Can manage employees and tasks'
                            : 'Works on assigned tasks'}
                        </div>
                      </div>
                      <input
                        type="radio"
                        name="selected-employee-role"
                        value={roleOption}
                        checked={isSelected}
                        onChange={(e) => handleRoleChange(selectedEmployee._id, e.target.value)}
                      />
                    </label>
                  );
                })}
              </div>
            </div>

            {selectedEmployee.role === 'employee' && (
              <div className="mt-5 pt-4 border-t border-dark-300">
                <label className="block text-xs font-medium text-dark-500 mb-2">Assign Manager</label>
                <select
                  className="input"
                  value={selectedEmployee.managerId || ''}
                  onChange={(e) => handleManagerChange(selectedEmployee._id, e.target.value)}
                >
                  <option value="">Unassigned</option>
                  {managers.map(m => (
                    <option key={m._id} value={m._id}>{m.name}</option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex justify-end space-x-3 mt-6">
              <button
                onClick={() => setShowEmployeeModal(false)}
                className="btn btn-secondary"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {showCreateModal && (
        <div className="modal-overlay" onClick={() => setShowCreateModal(false)}>
          <div className="modal-content max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4 shrink-0">
              <h2 className="text-xl font-semibold text-dark-800">Add Team Member</h2>
              <button
                onClick={() => setShowCreateModal(false)}
                className="p-2 hover:bg-dark-200 rounded-lg transition-colors"
              >
                x
              </button>
            </div>

            <div className="overflow-y-auto flex-1 space-y-4 pr-1">
              <div>
                <label className="block text-sm font-medium text-dark-700 mb-2">Full Name</label>
                <input
                  type="text"
                  className="input"
                  value={createForm.name}
                  onChange={(e) => handleCreateChange('name', e.target.value)}
                  placeholder="Enter full name"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-dark-700 mb-2">Email Address</label>
                <input
                  type="email"
                  className="input"
                  value={createForm.email}
                  onChange={(e) => handleCreateChange('email', e.target.value)}
                  placeholder="Enter email address"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-dark-700 mb-2">Mobile Number</label>
                <div className="flex gap-0">
                  <select
                    className="input rounded-r-none border-r-0 w-24 text-xs px-2 bg-dark-100 border-dark-300 focus:border-primary-500 focus:ring-1 focus:ring-primary-500"
                    value={createForm.countryCode}
                    onChange={(e) => handleCreateChange('countryCode', e.target.value)}
                  >
                    <option value="+91">🇮🇳 +91</option>
                    <option value="+1">🇺🇸 +1</option>
                    <option value="+44">🇬🇧 +44</option>
                    <option value="+61">🇦🇺 +61</option>
                    <option value="+86">🇨🇳 +86</option>
                    <option value="+49">🇩🇪 +49</option>
                    <option value="+33">🇫🇷 +33</option>
                    <option value="+81">🇯🇵 +81</option>
                    <option value="+82">🇰🇷 +82</option>
                    <option value="+65">🇸🇬 +65</option>
                    <option value="+60">🇲🇾 +60</option>
                    <option value="+66">🇹🇭 +66</option>
                    <option value="+84">🇻🇳 +84</option>
                    <option value="+971">🇦🇪 +971</option>
                    <option value="+966">🇸🇦 +966</option>
                    <option value="+92">🇵🇰 +92</option>
                    <option value="+880">🇧🇩 +880</option>
                    <option value="+94">🇱🇰 +94</option>
                    <option value="+977">🇳🇵 +977</option>
                    <option value="+62">🇮🇩 +62</option>
                  </select>
                  <input
                    type="tel"
                    className="input rounded-l-none border-l-0 focus:border-primary-500 focus:ring-1 focus:ring-primary-500"
                    value={createForm.mobile}
                    onChange={(e) => handleCreateChange('mobile', e.target.value.replace(/[^0-9]/g, ''))}
                    placeholder="Enter 10-digit number"
                    maxLength={10}
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-dark-700 mb-2">Temporary Password</label>
                <input
                  type="text"
                  className="input"
                  value={createForm.password}
                  onChange={(e) => handleCreateChange('password', e.target.value)}
                  placeholder="Set a temporary password"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-dark-700 mb-2">Role</label>
                <div className="grid grid-cols-2 gap-3">
                  {['manager', 'employee'].map((roleOption) => {
                    const isDisabled = user?.role === 'manager' && roleOption === 'manager';
                    const isSelected = createForm.role === roleOption;
                    return (
                      <label
                        key={roleOption}
                        className={`flex items-center justify-between gap-2 p-3 rounded-lg border cursor-pointer transition-colors ${
                          isSelected
                            ? 'border-primary-500 bg-primary-500/10'
                            : 'border-dark-300 hover:border-primary-400 hover:bg-primary-500/5'
                        } ${isDisabled ? 'opacity-50 cursor-not-allowed' : ''}`}
                      >
                        <div>
                          <div className="text-sm font-medium text-dark-800">{formatRole(roleOption)}</div>
                          <div className="text-xs text-dark-500 mt-1">
                            {roleOption === 'manager'
                              ? 'Can manage employees and tasks'
                              : 'Works on assigned tasks'}
                          </div>
                        </div>
                        <input
                          type="radio"
                          name="role"
                          value={roleOption}
                          checked={isSelected}
                          onChange={(e) => handleCreateChange('role', e.target.value)}
                          disabled={isDisabled}
                        />
                      </label>
                    );
                  })}
                </div>
              </div>

              {createForm.role === 'employee' && user?.role !== 'manager' && (
                <div>
                  <label className="block text-sm font-medium text-dark-700 mb-2">Assign Manager</label>
                  <select
                    className="input"
                    value={createForm.managerId}
                    onChange={(e) => handleCreateChange('managerId', e.target.value)}
                  >
                    <option value="">Select manager</option>
                    {managers.map(m => (
                      <option key={m._id} value={m._id}>{m.name}</option>
                    ))}
                  </select>
                  {managers.length === 0 && (
                    <p className="text-xs text-dark-500 mt-2">Create a manager first to assign employees.</p>
                  )}
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-dark-700 mb-2">Job Title</label>
                <input
                  type="text"
                  className="input"
                  value={createForm.jobTitle}
                  onChange={(e) => handleCreateChange('jobTitle', e.target.value)}
                  placeholder="e.g. Frontend Developer"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-dark-700 mb-2">Base Salary (₹)</label>
                <input
                  type="number"
                  className="input"
                  value={createForm.baseSalary}
                  onChange={(e) => handleCreateChange('baseSalary', e.target.value)}
                  placeholder="e.g. 65000"
                  min="0"
                />
              </div>
            </div>

            <div className="flex justify-end space-x-3 mt-4 shrink-0">
              <button
                onClick={() => {
                  setShowCreateModal(false);
                  resetCreateForm();
                }}
                className="btn btn-secondary"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateUser}
                className="btn btn-primary"
                disabled={createSubmitting}
              >
                {createSubmitting ? 'Creating...' : 'Create User'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ActionDialog
        open={!!deleteTarget}
        title="Deactivate User"
        message={deleteTarget ? `Are you sure you want to deactivate ${deleteTarget.userName}? This action cannot be undone.` : ''}
        confirmLabel="Deactivate"
        confirmVariant="danger"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => handleDeleteUser(deleteTarget.userId, deleteTarget.userName)}
      />

    </div>
  );
};

export default UnassignedEmployees;
