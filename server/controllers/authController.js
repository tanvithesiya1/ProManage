const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const User = require('../models/User');
const Organization = require('../models/Organization');
const constants = require('../config/constants');
const { recordDailyAttendance } = require('../utils/attendance');
const emailPattern = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i;

const getAccessTokenExpiry = () => process.env.JWT_ACCESS_EXPIRES_IN || process.env.JWT_EXPIRES_IN || '15m';
const getRefreshTokenExpiry = () => process.env.JWT_REFRESH_EXPIRES_IN || '30d';
const getRequiredEnv = (name) => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
};

const generateAccessToken = (user) => {
  return jwt.sign({ id: user._id }, getRequiredEnv('JWT_SECRET'), {
    expiresIn: getAccessTokenExpiry()
  });
};

const generateRefreshToken = (user) => {
  return jwt.sign({ id: user._id, tokenVersion: user.tokenVersion }, getRequiredEnv('JWT_REFRESH_SECRET'), {
    expiresIn: getRefreshTokenExpiry()
  });
};

const getAuthCookieOptions = () => {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000
  };
};

const getRefreshCookieOptions = () => {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    maxAge: 30 * 24 * 60 * 60 * 1000
  };
};

const issueCsrfToken = () => crypto.randomBytes(24).toString('hex');

const setAuthCookies = (res, accessToken, refreshToken) => {
  res.cookie('token', accessToken, getAuthCookieOptions());
  res.cookie('refreshToken', refreshToken, getRefreshCookieOptions());
  res.cookie('csrfToken', issueCsrfToken(), {
    httpOnly: false,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000
  });
};

const issueTokens = (user, res) => {
  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);
  setAuthCookies(res, accessToken, refreshToken);
  return { accessToken, refreshToken };
};

const serializeAuthUser = (user) => ({
  id: user._id,
  _id: user._id,
  name: user.name,
  email: user.email,
  mobile: user.mobile,
  avatar: user.avatar || '',
  mode: user.mode,
  role: user.role,
  organizationId: user.organizationId,
  casualLeaves: Number(user.casualLeaves ?? 12),
  sickLeaves: Number(user.sickLeaves ?? 12),
  leaveBalance: {
    casual: Number(user.leaveBalance?.casual ?? user.casualLeaves ?? 12),
    sick: Number(user.leaveBalance?.sick ?? user.sickLeaves ?? 12),
    unpaid: Number(user.leaveBalance?.unpaid ?? 0)
  }
});

const register = async (req, res) => {
  try {
    const { name, email, mobile, password, mode, role, organizationName, avatarData } = req.body;
    const normalizedEmail = email?.toLowerCase().trim();

    if (!emailPattern.test(normalizedEmail || '')) {
      return res.status(400).json({ message: 'Invalid email address' });
    }

    if (!constants.PASSWORD_REGEX.test(password)) {
      return res.status(400).json({ message: constants.PASSWORD_ERROR_MESSAGE });
    }

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists with this email' });
    }

    const existingMobileUser = await User.findOne({ mobile });
    if (existingMobileUser) {
      return res.status(400).json({ message: 'User already exists with this mobile number' });
    }

    let organizationId = null;
    const isOrgMode = mode === 'organization';
    const isBoss = isOrgMode && role === 'boss';

    // FIX 5: Block self-service joining of existing organizations via registration.
    // Non-boss org users must be created by a boss/manager via POST /api/users/organization/users.
    if (isOrgMode && !isBoss) {
      return res.status(403).json({
        message: 'Self-registration for organization roles is not allowed. Contact your organization admin.'
      });
    }

    if (isOrgMode && isBoss) {
      if (!organizationName) {
        return res.status(400).json({ message: 'Organization name is required' });
      }
      const existingOrg = await Organization.findOne({ name: organizationName.trim() });
      if (existingOrg) {
        return res.status(400).json({ message: 'Organization name already exists' });
      }
    }

    // FIX 6: User is created first (org needs owner _id), but org creation failure
    // rolls back the user document to prevent orphaned records.
    let createdOrg = null;

    const user = await User.create({
      name,
      email: normalizedEmail,
      mobile,
      password,
      avatar: avatarData || '',
      mode,
      role: mode === 'personal' ? 'personal' : role,
      organizationId: null,
      isVerified: true
    });

    if (isBoss) {
      try {
        createdOrg = await Organization.create({
          name: organizationName.trim(),
          owner: user._id
        });
        user.organizationId = createdOrg._id;
        await user.save();
      } catch (orgError) {
        // FIX 6: Roll back the user if org creation fails
        await User.deleteOne({ _id: user._id });
        if (orgError?.code === 11000) {
          return res.status(400).json({ message: 'Organization name already exists' });
        }
        throw orgError;
      }
    }

    const { accessToken } = issueTokens(user, res);

    return res.status(201).json({
      success: true,
      message: 'Registration successful.',
      token: accessToken,
      user: serializeAuthUser(user)
    });
  } catch (error) {
    console.error('Registration error:', error);
    if (error?.code === 11000) {
      if (error.keyPattern?.email) {
        return res.status(400).json({ message: 'User already exists with this email' });
      }
      if (error.keyPattern?.mobile) {
        return res.status(400).json({ message: 'User already exists with this mobile number' });
      }
    }
    res.status(500).json({ message: error.message });
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = email?.toLowerCase().trim();

    if (!normalizedEmail || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const user = await User.findOne({ email: normalizedEmail }).select('+password +loginAttempts +lockUntil');
    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    if (!user.isActive) {
      return res.status(401).json({ message: 'Account has been deactivated' });
    }

    if (user.isLocked()) {
      return res.status(423).json({ message: 'Account locked due to too many failed attempts. Try again later.' });
    }

    const isPasswordCorrect = await user.comparePassword(password);
    if (!isPasswordCorrect) {
      await user.incrementLoginAttempts();
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    if (!user.isVerified) {
      user.isVerified = true;
      await user.save();
    }

    await user.resetLoginAttempts();
    await recordDailyAttendance(user);

    const { accessToken } = issueTokens(user, res);

    res.json({
      success: true,
      token: accessToken,
      user: serializeAuthUser(user)
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Login failed. Please try again.' });
  }
};

const requestOTP = async (req, res) => {
  try {
    const { email } = req.body;
    const normalizedEmail = email?.toLowerCase().trim();
    if (!normalizedEmail) {
      return res.status(400).json({ message: 'Email is required' });
    }

    const user = await User.findOne({ email: normalizedEmail });
    if (!user || !user.isActive) {
      return res.json({ success: true, message: 'If the account exists, OTP has been sent.' });
    }

    const { generateOTP, storeOTP, sendOTP } = require('../utils/otp');
    const otpCode = generateOTP();
    await storeOTP(user.mobile, otpCode);
    await sendOTP(user.mobile, otpCode, user.email, user.name);

    res.json({ success: true, message: 'If the account exists, OTP has been sent.' });
  } catch (error) {
    console.error('Request OTP error:', error);
    res.status(500).json({ message: 'Failed to send OTP. Please try again.' });
  }
};

const verifyOTP = async (req, res) => {
  try {
    const { email, otp } = req.body;
    const normalizedEmail = email?.toLowerCase().trim();
    if (!normalizedEmail || !otp) {
      return res.status(400).json({ message: 'Email and OTP are required' });
    }

    const user = await User.findOne({ email: normalizedEmail });
    if (!user || !user.isActive) {
      return res.status(400).json({ message: 'Invalid or expired OTP' });
    }

    const { verifyOTP } = require('../utils/otp');
    const isValid = await verifyOTP(user.mobile, otp);
    if (!isValid) {
      return res.status(400).json({ message: 'Invalid or expired OTP' });
    }

    if (!user.isVerified) {
      user.isVerified = true;
      await user.save();
    }

    await recordDailyAttendance(user);

    const { accessToken } = issueTokens(user, res);

    res.json({
      success: true,
      token: accessToken,
      user: serializeAuthUser(user)
    });
  } catch (error) {
    console.error('Verify OTP error:', error);
    res.status(500).json({ message: 'OTP verification failed. Please try again.' });
  }
};

const forgotPassword = async (req, res) => {
  try {
    const { mobile } = req.body;
    if (!mobile) {
      return res.status(400).json({ message: 'Mobile number is required' });
    }

    const user = await User.findOne({ mobile });
    if (!user || !user.isActive) {
      return res.json({ success: true, message: 'If the account exists, OTP has been sent.' });
    }

    const { generateOTP, storeOTP, sendOTP } = require('../utils/otp');
    const otpCode = generateOTP();
    await storeOTP(user.mobile, otpCode);
    await sendOTP(user.mobile, otpCode, user.email, user.name);

    res.json({ success: true, message: 'If the account exists, OTP has been sent.' });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ message: 'Failed to send OTP. Please try again.' });
  }
};

const resetPassword = async (req, res) => {
  try {
    const { mobile, otp, newPassword } = req.body;
    if (!mobile || !otp || !newPassword) {
      return res.status(400).json({ message: 'Mobile, OTP, and new password are required' });
    }

    if (!constants.PASSWORD_REGEX.test(newPassword)) {
      return res.status(400).json({ message: constants.PASSWORD_ERROR_MESSAGE });
    }

    const user = await User.findOne({ mobile }).select('+password');
    if (!user || !user.isActive) {
      return res.status(404).json({ message: 'User not found or inactive' });
    }

    const { verifyOTP } = require('../utils/otp');
    const isValid = await verifyOTP(user.mobile, otp);
    if (!isValid) {
      return res.status(400).json({ message: 'Invalid or expired OTP' });
    }

    user.password = newPassword;
    user.isVerified = true;
    await user.save();

    res.json({ success: true, message: 'Password reset successfully. Please log in.' });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ message: 'Failed to reset password. Please try again.' });
  }
};

const logout = async (req, res) => {
  try {
    // FIX 3: Increment tokenVersion to invalidate any outstanding refresh tokens
    const refreshToken = req.cookies?.refreshToken;
    if (refreshToken) {
      try {
        const decoded = jwt.verify(refreshToken, getRequiredEnv('JWT_REFRESH_SECRET'));
        await User.findByIdAndUpdate(decoded.id, { $inc: { tokenVersion: 1 } });
      } catch (_) {
        // Expired or invalid refresh token — still proceed with logout
      }
    }

    if (req.session) {
      req.session.destroy(() => {});
    }
    res.clearCookie('token', { httpOnly: true, secure: isProd, sameSite: isProd ? 'none' : 'lax' });
    res.clearCookie('refreshToken', { httpOnly: true, secure: isProd, sameSite: isProd ? 'none' : 'lax' });
    res.clearCookie('csrfToken');
    res.json({ success: true, message: 'Logged out successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Logout failed. Please try again.' });
  }
};

const refresh = async (req, res) => {
  try {
    const refreshToken = req.cookies?.refreshToken;
    if (!refreshToken) {
      return res.status(401).json({ message: 'Refresh token missing' });
    }

    const decoded = jwt.verify(refreshToken, getRequiredEnv('JWT_REFRESH_SECRET'));
    const user = await User.findById(decoded.id);
    if (!user || !user.isActive) {
      return res.status(401).json({ message: 'Invalid refresh token' });
    }

    if (user.tokenVersion !== decoded.tokenVersion) {
      return res.status(401).json({ message: 'Refresh token revoked' });
    }

    const { accessToken } = issueTokens(user, res);
    res.json({ success: true, token: accessToken });
  } catch (error) {
    res.status(401).json({ message: 'Invalid refresh token' });
  }
};

module.exports = { register, login, requestOTP, verifyOTP, forgotPassword, resetPassword, logout, refresh };
