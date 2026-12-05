import React, { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { Eye, EyeOff, CheckSquare, User, Mail, Phone, Lock, Building, Camera } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import LoadingSpinner from '../components/LoadingSpinner';
import { emailPattern } from '../utils/validation';

const fileToDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });

const Register = () => {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [selectedAvatarFile, setSelectedAvatarFile] = useState(null);
  const fileInputRef = useRef(null);
  const { register: registerUser, loading } = useAuth();

  const {
    register,
    handleSubmit,
    formState: { errors },
    clearErrors,
    setError,
    setValue,
    watch,
  } = useForm({
    defaultValues: {
      mode: 'personal',
      role: 'personal',
      avatar: null,
    },
  });

  const watchMode = watch('mode');
  const watchRole = watch('role');
  const avatarField = register('avatar');

  const handleAvatarSelect = (event) => {
    const file = event.target.files?.[0];
    setValue('avatar', event.target.files);

    if (!file) {
      setAvatarPreview('');
      setSelectedAvatarFile(null);
      return;
    }

    if (!file.type.startsWith('image/')) {
      setError('root', { message: 'Please choose a valid image file.' });
      event.target.value = '';
      setValue('avatar', null);
      setAvatarPreview('');
      setSelectedAvatarFile(null);
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setError('root', { message: 'Profile picture must be smaller than 2MB.' });
      event.target.value = '';
      setValue('avatar', null);
      setAvatarPreview('');
      setSelectedAvatarFile(null);
      return;
    }

    clearErrors('root');
    setSelectedAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  };

  const onSubmit = async (data) => {
    try {
      if (data.mode === 'personal') {
        data.role = 'personal';
      }

      if (data.mode === 'organization' && data.role !== 'boss') {
        if (!data.organizationName) {
          setError('organizationName', { message: 'Organization name is required' });
          return;
        }
      }

      if (data.mode === 'organization' && data.role === 'boss' && !data.organizationName) {
        setError('organizationName', { message: 'Organization name is required for Boss' });
        return;
      }

      data.mobile = `+91${data.mobile}`;

      if (selectedAvatarFile) {
        data.avatarData = await fileToDataUrl(selectedAvatarFile);
      }

      const result = await registerUser(data);

      if (result.success) {
        navigate('/dashboard');
      } else if (!result.success) {
        setError('root', { message: result.message || 'Registration failed. Please try again.' });
      }
    } catch (error) {
      setError('root', { message: 'An unexpected error occurred. Please try again.' });
    }
  };

  const infoItems = [
    'Choose personal mode or organization mode',
    'Register once and continue inside one workspace',
    'Use mobile verification for secure onboarding',
  ];

  return (
    <div className="relative flex min-h-screen items-center overflow-hidden bg-dark-200 px-4 py-4 sm:px-6 lg:px-8">
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <div className="home-mesh absolute inset-0 opacity-50" />
        <div className="absolute left-[-10%] top-24 h-72 w-72 rounded-full bg-primary-500/10 blur-[140px]" />
        <div className="absolute right-[-8%] top-12 h-80 w-80 rounded-full bg-cyan-500/8 blur-[150px]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(15,23,42,0.94),rgba(15,23,42,1))]" />
      </div>

      <div className="relative mx-auto flex w-full max-w-6xl items-center justify-center">
        <div className="grid w-full max-w-[1080px] overflow-hidden rounded-[26px] border border-white/10 bg-[#1a2438]/95 shadow-[0_22px_60px_rgba(2,6,23,0.38)] backdrop-blur-xl lg:grid-cols-[0.9fr_1.1fr]">
          <div className="hidden border-r border-white/10 bg-[radial-gradient(circle_at_top_left,rgba(99,102,241,0.16),transparent_34%),linear-gradient(180deg,rgba(255,255,255,0.02),rgba(255,255,255,0.01))] p-6 lg:flex lg:flex-col lg:justify-between">
            <div>
              <Link to="/" className="inline-flex items-center gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-[18px] bg-gradient-to-br from-primary-500 to-secondary-500 text-white shadow-[0_12px_24px_rgba(59,130,246,0.34)]">
                  <CheckSquare className="h-4.5 w-4.5" />
                </div>
                <div>
                  <div className="font-display text-[2rem] font-semibold leading-none tracking-[-0.05em] text-dark-900">ProManage</div>
                  <div className="mt-1 text-[13px] text-dark-500">Task, team, and operations management</div>
                </div>
              </Link>

              <div className="mt-8 max-w-sm">
                <div className="inline-flex items-center gap-2 rounded-full border border-primary-400/20 bg-primary-500/10 px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-primary-300">
                  <CheckSquare className="h-3 w-3" />
                  Get started
                </div>
                <h1 className="mt-5 font-display text-[2.35rem] font-semibold leading-[0.98] tracking-[-0.05em] text-dark-900">
                  Build your workspace.
                </h1>
                <p className="mt-4 text-[14px] leading-7 text-dark-500">
                  Create your ProManage account to organize tasks, teams, attendance, leave, salary, and day-to-day work in one place.
                </p>
              </div>

              <div className="mt-6 grid gap-2.5">
                {infoItems.map((item) => (
                  <div key={item} className="rounded-[16px] border border-white/10 bg-white/[0.03] px-4 py-2.5 text-[14px] text-dark-600">
                    {item}
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-5 text-[13px] text-dark-500">
              Built for focused personal productivity and practical team operations.
            </div>
          </div>

          <div className="flex items-center p-5 sm:p-6 lg:p-7 xl:px-9">
            <div className="mx-auto w-full max-w-[460px]">
              <div className="text-center lg:text-left">
                <h2 className="text-[1.9rem] font-bold tracking-[-0.04em] text-dark-800">Create your account</h2>
                <p className="mt-1.5 text-[14px] text-dark-500">Join ProManage and boost your productivity</p>
                <div className="mt-4 flex flex-col items-center">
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
                    className="group relative"
                  >
                    {avatarPreview ? (
                      <img
                        src={avatarPreview}
                        alt="Selected profile"
                        className="h-16 w-16 rounded-full border border-white/15 object-cover shadow-[0_12px_24px_rgba(59,130,246,0.25)]"
                      />
                    ) : (
                      <div className="flex h-16 w-16 items-center justify-center rounded-full border border-primary-400/20 bg-gradient-to-br from-primary-500 to-secondary-500 text-white shadow-[0_12px_24px_rgba(59,130,246,0.3)]">
                        <Camera className="h-6 w-6" />
                      </div>
                    )}
                    <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/45 opacity-0 transition-opacity group-hover:opacity-100">
                      <Camera className="h-5 w-5 text-white" />
                    </span>
                  </button>
                  <p className="mt-3 text-center text-[12px] text-dark-500">Add a profile picture if you want</p>
                </div>
              </div>

              <form className="mt-6 space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
                <div className="space-y-3">
                    <>
                      <div className="grid gap-3 md:grid-cols-2">
                        <div>
                          <label htmlFor="name" className="mb-1.5 block text-sm font-medium text-dark-700">
                            Full Name
                          </label>
                          <div className="relative">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                              <User className="h-5 w-5 text-dark-400" />
                            </div>
                            <input
                              {...register('name', {
                                required: 'Full name is required',
                                minLength: { value: 2, message: 'Name must be at least 2 characters' },
                                maxLength: { value: 50, message: 'Name cannot exceed 50 characters' },
                                pattern: { value: /^[a-zA-Z\s]+$/, message: 'Name can only contain letters and spaces' },
                              })}
                              type="text"
                              className="input h-[44px] rounded-lg pl-10"
                              placeholder="Enter your full name"
                            />
                          </div>
                          {errors.name && <p className="mt-1 text-sm text-red-400">{errors.name.message}</p>}
                        </div>

                        <div>
                          <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-dark-700">
                            Email address
                          </label>
                          <div className="relative">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                              <Mail className="h-5 w-5 text-dark-400" />
                            </div>
                            <input
                              {...register('email', {
                                required: 'Email address is required',
                                pattern: { value: emailPattern, message: 'Please enter a valid email address' },
                              })}
                              type="email"
                              className="input h-[44px] rounded-lg pl-10"
                              placeholder="Enter your email address"
                            />
                          </div>
                          {errors.email && <p className="mt-1 text-sm text-red-400">{errors.email.message}</p>}
                          {!errors.email && <p className="mt-1 text-xs text-dark-500">Enter your email address.</p>}
                        </div>
                      </div>

                      <div className="grid gap-3 md:grid-cols-2">
                        <div>
                          <label htmlFor="mobile" className="mb-1.5 block text-sm font-medium text-dark-700">
                            Mobile Number
                          </label>
                          <div className="flex gap-0">
                            <div className="input flex h-[44px] w-[58px] items-center justify-center rounded-r-none border-r-0 bg-dark-100 px-1.5 text-sm font-medium text-dark-700">
                              +91
                            </div>
                            <div className="relative flex-1">
                              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                <Phone className="h-5 w-5 text-dark-400" />
                              </div>
                              <input
                                {...register('mobile', {
                                  required: 'Mobile number is required',
                                  pattern: { value: /^\d{10}$/, message: 'Enter a valid 10-digit mobile number' },
                                  minLength: { value: 10, message: 'Mobile number must be 10 digits' },
                                  maxLength: { value: 10, message: 'Mobile number must be 10 digits' },
                                })}
                                type="tel"
                                className="input h-[44px] rounded-l-none border-l-0 pl-10 focus:border-primary-500 focus:ring-1 focus:ring-primary-500"
                                placeholder="Enter 10-digit number"
                                maxLength="10"
                                onInput={(e) => {
                                  e.target.value = e.target.value.replace(/[^0-9]/g, '');
                                }}
                              />
                            </div>
                          </div>
                          {errors.mobile && <p className="mt-1 text-sm text-red-400">{errors.mobile.message}</p>}
                          <p className="mt-1 text-xs text-dark-500">We use this for account verification and notifications</p>
                        </div>

                        <div>
                          <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-dark-700">
                            Password
                          </label>
                          <div className="relative">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                              <Lock className="h-5 w-5 text-dark-400" />
                            </div>
                            <input
                              {...register('password', {
                                required: 'Password is required',
                                minLength: { value: 8, message: 'Password must be at least 8 characters' },
                                pattern: {
                                  value: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])/,
                                  message: 'Use uppercase, lowercase, number, and special character',
                                },
                              })}
                              type={showPassword ? 'text' : 'password'}
                              className="input h-[44px] rounded-lg pl-10 pr-10"
                              placeholder="Enter a strong password"
                            />
                            <button
                              type="button"
                              className="absolute inset-y-0 right-0 pr-3 flex items-center"
                              onClick={() => setShowPassword(!showPassword)}
                            >
                              {showPassword ? <EyeOff className="h-5 w-5 text-dark-400" /> : <Eye className="h-5 w-5 text-dark-400" />}
                            </button>
                          </div>
                          {errors.password && <p className="mt-1 text-sm text-red-400">{errors.password.message}</p>}
                        </div>
                      </div>

                      <div>
                        <label className="mb-2 block text-sm font-medium text-dark-700">Choose Mode</label>
                        <div className="grid grid-cols-2 gap-3">
                          <label className="relative">
                            <input {...register('mode', { required: 'Please select a mode' })} type="radio" value="personal" className="sr-only" />
                            <div
                              className={`rounded-xl border p-3 text-center transition-all ${
                                watchMode === 'personal' ? 'border-primary-500 bg-primary-500/10' : 'border-dark-300 hover:border-dark-400'
                              }`}
                            >
                              <User className="mx-auto mb-1.5 h-5 w-5 text-primary-500" />
                              <div className="text-sm font-medium text-dark-800">Personal</div>
                              <div className="mt-1 text-xs text-dark-500">Individual use</div>
                            </div>
                          </label>

                          <label className="relative">
                            <input {...register('mode', { required: 'Please select a mode' })} type="radio" value="organization" className="sr-only" />
                            <div
                              className={`rounded-xl border p-3 text-center transition-all ${
                                watchMode === 'organization' ? 'border-primary-500 bg-primary-500/10' : 'border-dark-300 hover:border-dark-400'
                              }`}
                            >
                              <Building className="mx-auto mb-1.5 h-5 w-5 text-primary-500" />
                              <div className="text-sm font-medium text-dark-800">Organization</div>
                              <div className="mt-1 text-xs text-dark-500">Team use</div>
                            </div>
                          </label>
                        </div>
                        {errors.mode && <p className="mt-1 text-sm text-red-400">{errors.mode.message}</p>}
                      </div>

                      {watchMode === 'organization' && (
                        <>
                          <div>
                            <label htmlFor="organizationName" className="mb-1.5 block text-sm font-medium text-dark-700">
                              Organization Name
                            </label>
                            <div className="relative">
                              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                <Building className="h-5 w-5 text-dark-400" />
                              </div>
                              <input
                                {...register('organizationName', {
                                  required: watchMode === 'organization' && watchRole === 'boss' ? 'Organization name is required' : false,
                                  maxLength: { value: 100, message: 'Organization name cannot exceed 100 characters' },
                                })}
                                type="text"
                                className="input h-[44px] rounded-lg pl-10"
                                placeholder="Enter organization name"
                              />
                            </div>
                            {errors.organizationName && <p className="mt-1 text-sm text-red-400">{errors.organizationName.message}</p>}
                          </div>

                          <div>
                            <label className="mb-2 block text-sm font-medium text-dark-700">Your Role</label>
                            <div className="space-y-2">
                              {[
                                { value: 'boss', label: 'Boss', desc: 'Full control over organization' },
                                { value: 'manager', label: 'Manager', desc: 'Assign and track tasks' },
                                { value: 'employee', label: 'Employee', desc: 'Complete assigned tasks' },
                              ].map((role) => (
                                <label key={role.value} className="flex cursor-pointer items-center rounded-xl border border-dark-300 px-3 py-2.5 hover:border-dark-400">
                                  <input
                                    {...register('role', { required: 'Please select a role' })}
                                    type="radio"
                                    value={role.value}
                                    className="h-4 w-4 border-dark-300 text-primary-500 focus:ring-primary-500"
                                  />
                                  <div className="ml-3">
                                    <div className="text-sm font-medium text-dark-800">{role.label}</div>
                                    <div className="text-xs text-dark-500">{role.desc}</div>
                                  </div>
                                </label>
                              ))}
                            </div>
                            {errors.role && <p className="mt-1 text-sm text-red-400">{errors.role.message}</p>}
                          </div>
                        </>
                      )}
                    </>
                </div>

                {errors.root && (
                  <div className="rounded-2xl border border-red-500/20 bg-red-500/10 p-3">
                    <p className="text-sm text-red-400">{errors.root.message}</p>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="home-glow-button inline-flex h-[46px] w-full items-center justify-center rounded-[14px] bg-gradient-to-r from-primary-500 to-secondary-500 px-5 text-[15px] font-semibold text-white shadow-[0_16px_30px_rgba(59,130,246,0.26)] transition-all duration-300 hover:-translate-y-0.5 disabled:pointer-events-none disabled:opacity-60"
                >
                  {loading ? <LoadingSpinner size="sm" /> : 'Create Account'}
                </button>

                <div className="border-t border-white/10 pt-5 text-center">
                  <p className="text-sm text-dark-500">
                    Already have an account?{' '}
                    <Link to="/login" className="font-medium text-primary-500 hover:text-primary-400 transition-colors">
                      Sign in
                    </Link>
                  </p>
                  <p className="mt-3 text-sm text-dark-500">
                    <Link to="/" className="font-medium text-primary-500 hover:text-primary-400 transition-colors">
                      Back to home
                    </Link>
                  </p>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Register;
