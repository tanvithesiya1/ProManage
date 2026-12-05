const express = require('express');
const { body } = require('express-validator');
const constants = require('../config/constants');
const validate = require('../middleware/validate');
const { authLimiter, otpLimiter } = require('../middleware/rateLimiter');
const { register, login, requestOTP, verifyOTP, forgotPassword, resetPassword, logout, refresh } = require('../controllers/authController');

const router = express.Router();

const registerValidation = [
  body('name').trim().isLength({ min: 2, max: 50 }).withMessage('Name must be 2-50 characters'),
  body('email')
    .isEmail()
    .withMessage('Please enter a valid email')
    .normalizeEmail(),
  body('mobile').matches(/^(\+\d{1,4})?\d{10}$/).withMessage('Please enter a valid mobile number'),
  body('password')
    .isLength({ min: constants.PASSWORD_MIN_LENGTH })
    .withMessage(constants.PASSWORD_ERROR_MESSAGE),
  body('mode').isIn(['personal', 'organization']).withMessage('Mode must be personal or organization'),
  body('role').isIn(['personal', 'boss', 'manager', 'employee']).withMessage('Invalid role')
];

const loginValidation = [
  body('email')
    .isEmail()
    .withMessage('Please enter a valid email')
    .normalizeEmail(),
  body('password').notEmpty().withMessage('Password is required')
];

router.post('/register', authLimiter, registerValidation, validate, register);
router.post('/login', authLimiter, loginValidation, validate, login);
router.post('/request-otp', otpLimiter, [
  body('email').isEmail().withMessage('Please enter a valid email').normalizeEmail()
], validate, requestOTP);
router.post('/verify-otp', otpLimiter, [
  body('email').isEmail().withMessage('Please enter a valid email').normalizeEmail(),
  body('otp').matches(/^\d{6}$/).withMessage('OTP must be 6 digits')
], validate, verifyOTP);
router.post('/forgot-password', otpLimiter, [
  body('mobile').matches(/^(\+\d{1,4})?\d{10}$/).withMessage('Please enter a valid mobile number')
], validate, forgotPassword);
router.post('/reset-password', otpLimiter, [
  body('mobile').matches(/^(\+\d{1,4})?\d{10}$/).withMessage('Please enter a valid mobile number'),
  body('otp').matches(/^\d{6}$/).withMessage('OTP must be 6 digits'),
  body('newPassword')
    .isLength({ min: constants.PASSWORD_MIN_LENGTH })
    .withMessage(constants.PASSWORD_ERROR_MESSAGE)
], validate, resetPassword);

router.post('/logout', logout);
router.post('/refresh', refresh);

module.exports = router;
