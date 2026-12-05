import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { Eye, EyeOff, CheckSquare, Mail, Lock, Phone } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import LoadingSpinner from '../components/LoadingSpinner';
import { validators } from '../utils/validation';

const Login = () => {
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [isResetMode, setIsResetMode] = useState(false);
  const navigate = useNavigate();
  const { login, requestPasswordReset, resetPassword, loading } = useAuth();
  
  const {
    register,
    handleSubmit,
    formState: { errors },
    setError,
    getValues,
    setValue,
    clearErrors
  } = useForm();

  useEffect(() => {
    const stored = sessionStorage.getItem('resetMode');
    if (stored === 'true') {
      setIsResetMode(true);
      const storedMobile = sessionStorage.getItem('resetMobile');
      const storedCountry = sessionStorage.getItem('resetCountryCode');
      if (storedMobile) {
        setValue('mobile', storedMobile);
      }
      if (storedCountry) {
        setValue('countryCode', storedCountry);
      }
    }
  }, [setValue]);

  const onSubmit = async (data) => {
    try {
      if (isResetMode) {
        if (!data.mobile || !data.otp || !data.newPassword) {
          setError('root', { message: 'Mobile, OTP, and new password are required' });
          return;
        }

        const countryCode = data.countryCode || '+1';
        const resetResult = await resetPassword(`${countryCode}${data.mobile}`, data.otp, data.newPassword);
        if (resetResult.success) {
          setIsResetMode(false);
          sessionStorage.removeItem('resetMode');
          sessionStorage.removeItem('resetMobile');
          sessionStorage.removeItem('resetCountryCode');
          return;
        }
        return;
      }

      const result = await login(data.email, data.password);
      
      if (result.success) {
        navigate('/dashboard');
      } else {
        setError('root', { message: result.message });
      }
    } catch (error) {
      setError('root', { message: 'An error occurred during login' });
    }
  };

  return (
    <div className="relative flex min-h-screen items-center overflow-hidden bg-dark-200 px-4 py-4 sm:px-6 lg:px-8">
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <div className="home-mesh absolute inset-0 opacity-50" />
        <div className="absolute left-[-10%] top-24 h-72 w-72 rounded-full bg-primary-500/10 blur-[140px]" />
        <div className="absolute right-[-8%] top-12 h-80 w-80 rounded-full bg-cyan-500/8 blur-[150px]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(15,23,42,0.94),rgba(15,23,42,1))]" />
      </div>

      <div className="relative mx-auto flex w-full max-w-6xl items-center justify-center">
        <div className="grid w-full max-w-[980px] overflow-hidden rounded-[26px] border border-white/10 bg-[#1a2438]/95 shadow-[0_22px_60px_rgba(2,6,23,0.38)] backdrop-blur-xl lg:grid-cols-[0.92fr_1.08fr]">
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
                  Secure access
                </div>
                <h1 className="mt-5 font-display text-[2.45rem] font-semibold leading-[0.98] tracking-[-0.05em] text-dark-900">
                  Work starts here.
                </h1>
                <p className="mt-4 text-[14px] leading-7 text-dark-500">
                  Sign in to continue managing tasks, analytics, attendance, leave, salary, and team operations from one place.
                </p>
              </div>

              <div className="mt-6 grid gap-2.5">
                {[
                  'Track personal and organization workflows',
                  'Open one clean workspace for tasks and reporting',
                  'Continue exactly where your day left off',
                ].map((item) => (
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
            <div className="mx-auto w-full max-w-[400px]">
              {/* Header */}
              <div className="text-center lg:text-left">
                <div className="flex justify-center lg:hidden">
                  <Link to="/" className="inline-flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-[18px] bg-gradient-to-br from-primary-500 to-secondary-500 text-white shadow-[0_12px_24px_rgba(59,130,246,0.35)]">
                      <CheckSquare className="h-5 w-5" />
                    </div>
                    <div className="text-left">
                      <div className="font-display text-xl font-semibold tracking-tight text-dark-900">ProManage</div>
                      <div className="text-[13px] text-dark-500">Productivity platform</div>
                    </div>
                  </Link>
                </div>

                <h2 className="mt-3 text-[1.9rem] font-bold tracking-[-0.04em] text-dark-800">Welcome back</h2>
                <p className="mt-1.5 text-[14px] text-dark-500">Sign in to your ProManage account</p>
              </div>

              {/* Form */}
              <form
                className="mt-6 space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSubmit(onSubmit)(e);
                }}
                noValidate
              >
                <div className="space-y-3">
            {!isResetMode && (
              <>
                {/* Email */}
                <div>
                  <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-dark-700">
                    Email address
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Mail className="h-5 w-5 text-dark-400" />
                    </div>
                    <input
                      {...register('email', validators.email)}
                      type="email"
                      className="input h-[44px] rounded-lg pl-10"
                      placeholder="Enter your email"
                      autoComplete="email"
                      aria-label="Email address"
                      aria-invalid={errors.email ? 'true' : 'false'}
                    />
                  </div>
                  {errors.email && (
                    <p className="mt-1 text-sm text-red-400">{errors.email.message}</p>
                  )}
                </div>

                {/* Password */}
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
                        minLength: {
                          value: 8,
                          message: 'Password must be at least 8 characters'
                        },
                        pattern: {
                          value: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])/,
                          message: 'Use uppercase, lowercase, number, and special character'
                        }
                      })}
                      type={showPassword ? 'text' : 'password'}
                      className="input h-[44px] rounded-lg pl-10 pr-10"
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      aria-label="Password"
                      aria-invalid={errors.password ? 'true' : 'false'}
                    />
                    <button
                      type="button"
                      className="absolute inset-y-0 right-0 pr-3 flex items-center"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? (
                        <EyeOff className="h-5 w-5 text-dark-400" />
                      ) : (
                        <Eye className="h-5 w-5 text-dark-400" />
                      )}
                    </button>
                  </div>
                  {errors.password && (
                    <p className="mt-1 text-sm text-red-400">{errors.password.message}</p>
                  )}
                </div>
              </>
            )}

            {isResetMode && (
              <>
                {/* Mobile */}
                <div>
                  <label htmlFor="mobile" className="mb-1.5 block text-sm font-medium text-dark-700">
                    Mobile Number
                  </label>
                  <div className="flex gap-0">
                    <select
                      {...register('countryCode')}
                      className="input h-[44px] w-20 rounded-r-none border-r-0 bg-dark-100 px-2 text-xs border-dark-300 focus:border-primary-500 focus:ring-1 focus:ring-primary-500"
                      defaultValue={sessionStorage.getItem('resetCountryCode') || '+1'}
                      onChange={(e) => sessionStorage.setItem('resetCountryCode', e.target.value)}
                    >
                      <option value="+91">+91</option>
                      <option value="+1">+1</option>
                      <option value="+44">+44</option>
                      <option value="+61">+61</option>
                      <option value="+86">+86</option>
                      <option value="+49">+49</option>
                      <option value="+33">+33</option>
                      <option value="+81">+81</option>
                      <option value="+82">+82</option>
                      <option value="+65">+65</option>
                      <option value="+60">+60</option>
                      <option value="+66">+66</option>
                      <option value="+84">+84</option>
                      <option value="+971">+971</option>
                      <option value="+966">+966</option>
                      <option value="+92">+92</option>
                      <option value="+880">+880</option>
                      <option value="+94">+94</option>
                      <option value="+977">+977</option>
                      <option value="+62">+62</option>
                    </select>
                    <div className="relative flex-1">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Phone className="h-5 w-5 text-dark-400" />
                      </div>
                      <input
                        {...register('mobile', {
                          required: 'Mobile number is required',
                          pattern: {
                            value: /^\d{10}$/,
                            message: 'Enter a valid 10-digit mobile number'
                          }
                        })}
                        type="text"
                        className="input h-[44px] rounded-l-none border-l-0 pl-10 focus:border-primary-500 focus:ring-1 focus:ring-primary-500"
                        placeholder="Enter 10-digit number"
                        maxLength={10}
                        onInput={(e) => {
                          e.target.value = e.target.value.replace(/[^0-9]/g, '');
                          sessionStorage.setItem('resetMobile', e.target.value);
                        }}
                      />
                    </div>
                  </div>
                  {errors.mobile && (
                    <p className="mt-1 text-sm text-red-400">{errors.mobile.message}</p>
                  )}
                </div>

                {/* OTP */}
                <div>
                  <label htmlFor="otp" className="mb-1.5 block text-sm font-medium text-dark-700">
                    OTP
                  </label>
                  <input
                    {...register('otp', {
                      required: 'OTP is required',
                      pattern: {
                        value: /^\d{6}$/,
                        message: 'OTP must be 6 digits'
                      }
                    })}
                    type="text"
                    className="input h-[44px] rounded-lg"
                    placeholder="Enter 6-digit OTP"
                    maxLength={6}
                  />
                  {errors.otp && (
                    <p className="mt-1 text-sm text-red-400">{errors.otp.message}</p>
                  )}
                </div>

                {/* New Password */}
                <div>
                  <label htmlFor="newPassword" className="mb-1.5 block text-sm font-medium text-dark-700">
                    New Password
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Lock className="h-5 w-5 text-dark-400" />
                    </div>
                    <input
                      {...register('newPassword', {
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
                      className="input h-[44px] rounded-lg pl-10 pr-10"
                      placeholder="Enter new password"
                    />
                    <button
                      type="button"
                      className="absolute inset-y-0 right-0 pr-3 flex items-center"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                    >
                      {showNewPassword ? (
                        <EyeOff className="h-5 w-5 text-dark-400" />
                      ) : (
                        <Eye className="h-5 w-5 text-dark-400" />
                      )}
                    </button>
                  </div>
                  {errors.newPassword && (
                    <p className="mt-1 text-sm text-red-400">{errors.newPassword.message}</p>
                  )}
                </div>

                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    className="text-sm text-primary-500 hover:text-primary-400"
                    onClick={async () => {
                      const mobile = getValues('mobile');
                      const countryCode = getValues('countryCode') || '+1';
                      if (!mobile) {
                        setError('mobile', { message: 'Mobile number is required' });
                        return;
                      }
                      sessionStorage.setItem('resetMode', 'true');
                      sessionStorage.setItem('resetMobile', mobile);
                      sessionStorage.setItem('resetCountryCode', countryCode);
                      clearErrors(['otp', 'newPassword', 'root']);
                      await requestPasswordReset(`${countryCode}${mobile}`);
                    }}
                  >
                    Send OTP
                  </button>
                  <button
                    type="button"
                    className="text-sm text-dark-500 hover:text-dark-700"
                    onClick={() => {
                      setIsResetMode(false);
                      sessionStorage.removeItem('resetMode');
                    }}
                  >
                    Back to login
                  </button>
                </div>
              </>
            )}
                </div>

                {/* Error message */}
                {errors.root && (
                  <div className="rounded-2xl border border-red-500/20 bg-red-500/10 p-3">
                    <p className="text-sm text-red-400">{errors.root.message}</p>
                  </div>
                )}

                {/* Submit button */}
                <button
                  type="submit"
                  disabled={loading}
                  className="home-glow-button inline-flex h-[46px] w-full items-center justify-center rounded-[14px] bg-gradient-to-r from-primary-500 to-secondary-500 px-5 text-[15px] font-semibold text-white shadow-[0_16px_30px_rgba(59,130,246,0.26)] transition-all duration-300 hover:-translate-y-0.5 disabled:pointer-events-none disabled:opacity-60"
                  onClick={(e) => {
                    e.preventDefault();
                    handleSubmit(onSubmit)(e);
                  }}
                >
                  {loading ? <LoadingSpinner size="sm" /> : isResetMode ? 'Reset Password' : 'Sign in'}
                </button>

                {!isResetMode && (
                  <>
                    {/* Forgot password link */}
                    <div className="text-center">
                      <button
                        type="button"
                        className="text-sm text-primary-500 hover:text-primary-400"
                        onClick={() => setIsResetMode(true)}
                      >
                        Forgot password?
                      </button>
                    </div>
                  </>
                )}

                {/* Register link */}
                <div className="border-t border-white/10 pt-5 text-center">
                  <p className="text-sm text-dark-500">
                    Don&apos;t have an account?{' '}
                    <Link
                      to="/register"
                      className="font-medium text-primary-500 hover:text-primary-400 transition-colors"
                    >
                      Sign up
                    </Link>
                  </p>
                  <p className="mt-3 text-sm text-dark-500">
                    <Link
                      to="/"
                      className="font-medium text-primary-500 hover:text-primary-400 transition-colors"
                    >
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

export default Login;
