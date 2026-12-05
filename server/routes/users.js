const express = require('express');
const { body } = require('express-validator');
const constants = require('../config/constants');
const validate = require('../middleware/validate');
const upload = require('../middleware/upload');
const {
  getMe,
  updateProfile,
  changePassword,
  getOrganizationUsers,
  getAdminDirectory,
  createOrganizationUser,
  updateUserRole,
  updateUserManager,
  deleteUser,
  updateUserSalary
} = require('../controllers/userController');
const { auth, authorize } = require('../middleware/auth');

const router = express.Router();

const updateProfileValidation = [
  body('name').optional().trim().isLength({ min: 2, max: 50 }).withMessage('Name must be 2-50 characters'),
  body('email').optional().isEmail().withMessage('Please enter a valid email').normalizeEmail(),
  body('mobile').optional().matches(/^\+91\d{10}$/).withMessage('Mobile must be +91 followed by 10 digits'),
  body('currentPassword').notEmpty().withMessage('Current password is required')
];

const changePasswordValidation = [
  body('currentPassword').notEmpty().withMessage('Current password is required'),
  body('newPassword')
    .isLength({ min: constants.PASSWORD_MIN_LENGTH })
    .withMessage(constants.PASSWORD_ERROR_MESSAGE)
];

router.get('/me', auth, getMe);
router.get('/admin/directory', auth, authorize('admin'), getAdminDirectory);
router.patch('/profile', auth, upload.single('avatar'), updateProfileValidation, validate, updateProfile);
router.patch('/password', auth, changePasswordValidation, validate, changePassword);
router.get('/organization', auth, authorize('boss', 'manager'), getOrganizationUsers);
router.post('/organization/users', auth, authorize('boss', 'manager'), [
  body('name').trim().isLength({ min: 2, max: 50 }).withMessage('Name must be 2-50 characters'),
  body('email').isEmail().withMessage('Please enter a valid email').normalizeEmail(),
  body('mobile').matches(/^\+91\d{10}$/).withMessage('Mobile must be +91 followed by 10 digits'),
  body('password')
    .isLength({ min: constants.PASSWORD_MIN_LENGTH })
    .withMessage(constants.PASSWORD_ERROR_MESSAGE),
  body('role').isIn(['manager', 'employee']).withMessage('Role must be manager or employee'),
  body('managerId').optional().isMongoId().withMessage('Invalid manager id')
], validate, createOrganizationUser);
router.patch('/:id/role', auth, authorize('boss'), [
  body('role').isIn(['manager', 'employee']).withMessage('Role must be manager or employee')
], validate, updateUserRole);
router.patch('/:id/manager', auth, authorize('boss'), [
  body('managerId').optional().isMongoId().withMessage('Invalid manager id')
], validate, updateUserManager);
router.patch('/:id/salary', auth, authorize('admin', 'boss'), [
  body('base').isNumeric().withMessage('Base salary must be a number')
], validate, updateUserSalary);
router.delete('/:id', auth, authorize('boss'), deleteUser);

module.exports = router;
