import React, { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { User, Mail, Phone, Lock, Eye, EyeOff, Save, Camera } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { userAPI } from '../utils/api';
import { getInitials, getAvatarColor, formatRole, getUserAvatarUrl } from '../utils/helpers';
import { emailPattern } from '../utils/validation';
import LoadingSpinner from '../components/LoadingSpinner';
import toast from 'react-hot-toast';

const fileToDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });

const Profile = () => {
  const { user, updateUser } = useAuth();
  const [activeTab, setActiveTab] = useState('profile');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showProfilePassword, setShowProfilePassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [selectedAvatarFile, setSelectedAvatarFile] = useState(null);
  const fileInputRef = useRef(null);

  // Profile form
  const stripPrefix = (mobile) => (mobile || '').replace(/^\+91/, '');

  const {
    register: registerProfile,
    handleSubmit: handleProfileSubmit,
    formState: { errors: profileErrors },
    reset: resetProfileForm,
    setValue: setProfileValue
  } = useForm({
    defaultValues: {
      name: user?.name || '',
      email: user?.email || '',
      mobile: stripPrefix(user?.mobile),
      currentPassword: '',
      avatar: null
    }
  });

  const avatarField = registerProfile('avatar');
  const currentAvatar = avatarPreview || getUserAvatarUrl(user?.avatar);

  // Password form
  const {
    register: registerPassword,
    handleSubmit: handlePasswordSubmit,
    formState: { errors: passwordErrors },
    reset: resetPasswordForm
  } = useForm();

  const onProfileSubmit = async (data) => {
    try {
      setLoading(true);
      const payload = {
        name: data.name,
        email: data.email,
        mobile: `+91${data.mobile}`,
        currentPassword: data.currentPassword
      };

      const avatarFile = selectedAvatarFile;
      if (avatarFile) {
        if (avatarFile.size > 2 * 1024 * 1024) {
          toast.error('Please choose an image smaller than 2MB');
          setLoading(false);
          return;
        }

        payload.avatarData = await fileToDataUrl(avatarFile);
      }

      const response = await userAPI.updateProfile(payload);
      updateUser(response.data.user);
      resetProfileForm({
        name: response.data.user?.name || '',
        email: response.data.user?.email || '',
        mobile: stripPrefix(response.data.user?.mobile),
        currentPassword: '',
        avatar: null
      });
      setAvatarPreview('');
      setSelectedAvatarFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      toast.success('Profile updated successfully!');
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to update profile';
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const onPasswordSubmit = async (data) => {
    try {
      setLoading(true);
      await userAPI.changePassword(data);
      toast.success('Password changed successfully!');
      resetPasswordForm();
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to change password';
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const handleAvatarSelect = (event) => {
    const file = event.target.files?.[0];
    setProfileValue('avatar', event.target.files);

    if (!file) {
      setAvatarPreview('');
      setSelectedAvatarFile(null);
      return;
    }

    if (!file.type.startsWith('image/')) {
      toast.error('Please choose an image file');
      event.target.value = '';
      setProfileValue('avatar', null);
      setAvatarPreview('');
      setSelectedAvatarFile(null);
      return;
    }

    setSelectedAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  };

  const tabs = [
    { id: 'profile', label: 'Profile Information', icon: User },
    { id: 'password', label: 'Change Password', icon: Lock }
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-dark-800">Profile Settings</h1>
        <p className="text-dark-500 mt-1">
          Manage your account settings and preferences
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Profile Card */}
        <div className="lg:col-span-1">
          <div className="card text-center">
            <input
              {...avatarField}
              ref={(element) => {
                avatarField.ref(element);
                fileInputRef.current = element;
              }}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(event) => {
                avatarField.onChange(event);
                handleAvatarSelect(event);
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="group relative mx-auto mb-4 block"
            >
              {currentAvatar ? (
                <img
                  src={currentAvatar}
                  alt={user?.name || 'Profile'}
                  className="w-20 h-20 rounded-full object-cover border-2 border-dark-300"
                />
              ) : (
                <div className={`w-20 h-20 rounded-full flex items-center justify-center text-white text-2xl font-bold ${getAvatarColor(user?.name)}`}>
                  {getInitials(user?.name)}
                </div>
              )}
              <span className="absolute inset-0 rounded-full bg-black/45 opacity-0 transition-opacity group-hover:opacity-100 flex items-center justify-center">
                <Camera className="w-5 h-5 text-white" />
              </span>
            </button>
            <h3 className="text-lg font-semibold text-dark-800 mb-1">
              {user?.name}
            </h3>
            <p className="text-sm text-dark-500 mb-2">{user?.email}</p>
            <div className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-primary-500/10 text-primary-500 border border-primary-500/20">
              {formatRole(user?.role)}
            </div>
            {user?.mode === 'organization' && (
              <p className="text-xs text-dark-400 mt-2">
                Organization Mode
              </p>
            )}
          </div>
        </div>

        {/* Settings */}
        <div className="lg:col-span-3">
          <div className="card">
            {/* Tabs */}
            <div className="flex space-x-1 mb-6 bg-dark-200 p-1 rounded-lg">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex-1 flex items-center justify-center px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                      activeTab === tab.id
                        ? 'bg-dark-100 text-dark-800 shadow-sm'
                        : 'text-dark-500 hover:text-dark-700'
                    }`}
                  >
                    <Icon className="w-4 h-4 mr-2" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Profile Tab */}
            {activeTab === 'profile' && (
              <form onSubmit={handleProfileSubmit(onProfileSubmit)} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Name */}
                  <div>
                    <label className="block text-sm font-medium text-dark-700 mb-2">
                      <User className="w-4 h-4 inline mr-1" />
                      Full Name
                    </label>
                    <input
                      {...registerProfile('name', {
                        required: 'Name is required',
                        minLength: {
                          value: 2,
                          message: 'Name must be at least 2 characters'
                        },
                        maxLength: {
                          value: 50,
                          message: 'Name cannot exceed 50 characters'
                        }
                      })}
                      type="text"
                      className="input"
                      placeholder="Enter your full name"
                    />
                    {profileErrors.name && (
                      <p className="mt-1 text-sm text-red-400">{profileErrors.name.message}</p>
                    )}
                  </div>

                  {/* Email */}
                  <div>
                    <label className="block text-sm font-medium text-dark-700 mb-2">
                      <Mail className="w-4 h-4 inline mr-1" />
                      Email Address
                    </label>
                    <input
                      {...registerProfile('email', {
                        required: 'Email address is required',
                        pattern: {
                          value: emailPattern,
                          message: 'Please enter a valid email address'
                        }
                      })}
                      type="email"
                      className="input"
                      placeholder="Enter your email address"
                    />
                    {profileErrors.email && (
                      <p className="mt-1 text-sm text-red-400">{profileErrors.email.message}</p>
                    )}
                    {!profileErrors.email && (
                      <p className="mt-1 text-xs text-dark-500">Your account email address.</p>
                    )}
                  </div>

                  {/* Mobile */}
                  <div>
                    <label className="block text-sm font-medium text-dark-700 mb-2">
                      <Phone className="w-4 h-4 inline mr-1" />
                      Mobile Number
                    </label>
                    <div className="flex">
                      <span className="inline-flex items-center px-3 rounded-l-lg border border-r-0 border-dark-300 bg-dark-200 text-dark-500 text-sm">
                        +91
                      </span>
                      <input
                        {...registerProfile('mobile', {
                          required: 'Mobile number is required',
                          pattern: {
                            value: /^\d{10}$/,
                            message: 'Mobile number must be exactly 10 digits'
                          },
                          minLength: { value: 10, message: 'Mobile number must be exactly 10 digits' },
                          maxLength: { value: 10, message: 'Mobile number must be exactly 10 digits' }
                        })}
                        type="tel"
                        className="input rounded-l-none"
                        placeholder="Enter 10-digit number"
                        maxLength={10}
                        onInput={(e) => { e.target.value = e.target.value.replace(/[^0-9]/g, ''); }}
                      />
                    </div>
                    {profileErrors.mobile && (
                      <p className="mt-1 text-sm text-red-400">{profileErrors.mobile.message}</p>
                    )}
                  </div>

                  {/* Current Password */}
                  <div>
                    <label className="block text-sm font-medium text-dark-700 mb-2">
                      <Lock className="w-4 h-4 inline mr-1" />
                      Current Password
                    </label>
                    <div className="relative">
                      <input
                        {...registerProfile('currentPassword', {
                          required: 'Current password is required'
                        })}
                        type={showProfilePassword ? 'text' : 'password'}
                        className="input pr-10"
                        placeholder="Enter your current password"
                      />
                      <button
                        type="button"
                        className="absolute inset-y-0 right-0 pr-3 flex items-center"
                        onClick={() => setShowProfilePassword(!showProfilePassword)}
                      >
                        {showProfilePassword ? (
                          <EyeOff className="h-5 w-5 text-dark-400" />
                        ) : (
                          <Eye className="h-5 w-5 text-dark-400" />
                        )}
                      </button>
                    </div>
                    {profileErrors.currentPassword && (
                      <p className="mt-1 text-sm text-red-400">{profileErrors.currentPassword.message}</p>
                    )}
                  </div>

                  {/* Mode & Role (Read-only) */}
                  <div>
                    <label className="block text-sm font-medium text-dark-700 mb-2">
                      Account Type
                    </label>
                    <input
                      type="text"
                      value={`${user?.mode === 'personal' ? 'Personal' : 'Organization'} - ${formatRole(user?.role)}`}
                      className="input bg-dark-200 cursor-not-allowed"
                      disabled
                    />
                    <p className="mt-1 text-xs text-dark-500">
                      Account type cannot be changed
                    </p>
                  </div>
                </div>

                {/* Submit Button */}
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={loading}
                    className="btn btn-primary"
                  >
                    {loading ? (
                      <LoadingSpinner size="sm" />
                    ) : (
                      <>
                        <Save className="w-4 h-4 mr-2" />
                        Save Changes
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}

            {/* Password Tab */}
            {activeTab === 'password' && (
              <form onSubmit={handlePasswordSubmit(onPasswordSubmit)} className="space-y-6">
                <div className="max-w-md space-y-4">
                  {/* Current Password */}
                  <div>
                    <label className="block text-sm font-medium text-dark-700 mb-2">
                      Current Password
                    </label>
                    <div className="relative">
                      <input
                        {...registerPassword('currentPassword', {
                          required: 'Current password is required'
                        })}
                        type={showCurrentPassword ? 'text' : 'password'}
                        className="input pr-10"
                        placeholder="Enter your current password"
                      />
                      <button
                        type="button"
                        className="absolute inset-y-0 right-0 pr-3 flex items-center"
                        onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                      >
                        {showCurrentPassword ? (
                          <EyeOff className="h-4 w-4 text-dark-400" />
                        ) : (
                          <Eye className="h-4 w-4 text-dark-400" />
                        )}
                      </button>
                    </div>
                    {passwordErrors.currentPassword && (
                      <p className="mt-1 text-sm text-red-400">{passwordErrors.currentPassword.message}</p>
                    )}
                  </div>

                  {/* New Password */}
                  <div>
                    <label className="block text-sm font-medium text-dark-700 mb-2">
                      New Password
                    </label>
                    <div className="relative">
                      <input
                      {...registerPassword('newPassword', {
                        required: 'New password is required',
                        minLength: {
                          value: 8,
                          message: 'Password must be at least 8 characters'
                        },
                        pattern: {
                          value: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])/,
                          message: 'Use uppercase, lowercase, number, and special character'
                        }
                      })}
                        type={showNewPassword ? 'text' : 'password'}
                        className="input pr-10"
                        placeholder="Enter your new password"
                      />
                      <button
                        type="button"
                        className="absolute inset-y-0 right-0 pr-3 flex items-center"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                      >
                        {showNewPassword ? (
                          <EyeOff className="h-4 w-4 text-dark-400" />
                        ) : (
                          <Eye className="h-4 w-4 text-dark-400" />
                        )}
                      </button>
                    </div>
                    {passwordErrors.newPassword && (
                      <p className="mt-1 text-sm text-red-400">{passwordErrors.newPassword.message}</p>
                    )}
                  </div>

                  {/* Password Requirements */}
                  <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-3">
                    <p className="text-sm text-blue-400 font-medium mb-1">Password Requirements:</p>
                    <ul className="text-xs text-blue-300 space-y-1">
                      <li>- At least 8 characters long</li>
                      <li>- Include uppercase, lowercase, number, and special character</li>
                      <li>- Use a strong, unique password</li>
                      <li>- Consider using a password manager</li>
                    </ul>
                  </div>
                </div>

                {/* Submit Button */}
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={loading}
                    className="btn btn-primary"
                  >
                    {loading ? (
                      <LoadingSpinner size="sm" />
                    ) : (
                      <>
                        <Lock className="w-4 h-4 mr-2" />
                        Change Password
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;
