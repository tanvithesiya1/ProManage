const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const constants = require('../config/constants');

const otpSchema = new mongoose.Schema({
  mobile: { type: String, required: true, index: true },
  otp: { type: String, required: true }, // stores bcrypt hash
  attempts: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true, index: { expires: 0 } }
});

const OTP = mongoose.model('OTP', otpSchema);

const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

// FIX 1: Hash OTP before storing — never persist raw OTP
const storeOTP = async (mobile, otp) => {
  await OTP.deleteMany({ mobile });
  const expiresAt = new Date(Date.now() + constants.OTP_EXPIRY_MINUTES * 60 * 1000);
  const hashedOtp = await bcrypt.hash(otp, 10);
  await OTP.create({ mobile, otp: hashedOtp, expiresAt });
};

// FIX 1 + FIX 2: Compare via bcrypt; increment attempts only on failure
const verifyOTP = async (mobile, otp) => {
  const stored = await OTP.findOne({ mobile });

  if (!stored) return false;

  // Guard against TTL lag: reject and delete if already expired
  if (stored.expiresAt <= new Date()) {
    await OTP.deleteOne({ _id: stored._id });
    return false;
  }

  // FIX 2 step 1: check attempt limit before anything else
  if (stored.attempts >= constants.OTP_MAX_ATTEMPTS) {
    await OTP.deleteOne({ _id: stored._id });
    return false;
  }

  // FIX 2 step 2: check OTP correctness first
  const isMatch = await bcrypt.compare(otp, stored.otp);

  if (isMatch) {
    // Correct — delete record and return success
    await OTP.deleteOne({ _id: stored._id });
    return true;
  }

  // FIX 2 step 3: only increment on wrong OTP
  stored.attempts += 1;
  await stored.save();
  return false;
};

const sendOTP = async (mobile, otp, email, name) => {
  console.log(`[DEV] OTP for ${mobile}: ${otp}`);
  if (email) {
    const { sendOTPEmail } = require('./email');
    await sendOTPEmail(email, name || 'User', otp);
  }
  return true;
};

module.exports = { generateOTP, storeOTP, verifyOTP, sendOTP };
