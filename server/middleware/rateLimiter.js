const rateLimit = require('express-rate-limit');
const constants = require('../config/constants');

const passthroughLimiter = (req, res, next) => next();
const isProduction = process.env.NODE_ENV === 'production';

const authLimiter = isProduction
  ? rateLimit({
      windowMs: constants.AUTH_RATE_LIMIT_WINDOW_MS,
      max: constants.AUTH_RATE_LIMIT_MAX,
      message: 'Too many login attempts. Please try again after 15 minutes.',
      standardHeaders: true,
      legacyHeaders: false
    })
  : passthroughLimiter;

const otpLimiter = isProduction
  ? rateLimit({
      windowMs: constants.OTP_RATE_LIMIT_WINDOW_MS,
      max: constants.OTP_RATE_LIMIT_MAX,
      message: 'Too many OTP requests. Please try again after 15 minutes.',
      standardHeaders: true,
      legacyHeaders: false
    })
  : passthroughLimiter;

const apiLimiter = isProduction
  ? rateLimit({
      windowMs: constants.API_RATE_LIMIT_WINDOW_MS,
      max: constants.API_RATE_LIMIT_MAX,
      message: 'Too many requests. Please try again later.',
      standardHeaders: true,
      legacyHeaders: false
    })
  : passthroughLimiter;

module.exports = { authLimiter, otpLimiter, apiLimiter };
