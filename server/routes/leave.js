const express = require('express');
const { body, param, query } = require('express-validator');
const validate = require('../middleware/validate');
const { auth } = require('../middleware/auth');
const { applyLeave, getMyLeaves, getTeamLeaves, getLeaveCalendar, updateLeaveStatus, updateMyLeave, deleteMyLeave, requestLeaveCancellation, updateLeaveCancellationStatus } = require('../controllers/leaveController');

const router = express.Router();

router.post('/apply', auth, [
  body('fromDate').matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('From date must be in YYYY-MM-DD format'),
  body('toDate').matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('To date must be in YYYY-MM-DD format'),
  body('type').isIn(['casual', 'sick', 'unpaid']).withMessage('Invalid leave type'),
  body('isHalfDay').optional().isBoolean().withMessage('Half-day flag must be true or false'),
  body('reason').optional().trim().isLength({ max: 500 }).withMessage('Reason cannot exceed 500 characters')
], validate, applyLeave);

router.patch('/:id', auth, [
  param('id').isMongoId().withMessage('Invalid leave ID'),
  body('fromDate').matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('From date must be in YYYY-MM-DD format'),
  body('toDate').matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('To date must be in YYYY-MM-DD format'),
  body('type').isIn(['casual', 'sick', 'unpaid']).withMessage('Invalid leave type'),
  body('isHalfDay').optional().isBoolean().withMessage('Half-day flag must be true or false'),
  body('reason').optional().trim().isLength({ max: 500 }).withMessage('Reason cannot exceed 500 characters')
], validate, updateMyLeave);

router.delete('/:id', auth, [
  param('id').isMongoId().withMessage('Invalid leave ID')
], validate, deleteMyLeave);

router.post('/:id/cancel-request', auth, [
  param('id').isMongoId().withMessage('Invalid leave ID'),
  body('reason').trim().isLength({ min: 1, max: 500 }).withMessage('Notice reason must be 1-500 characters')
], validate, requestLeaveCancellation);

router.patch('/:id/cancel-request/status', auth, [
  param('id').isMongoId().withMessage('Invalid leave ID'),
  body('status').isIn(['approved', 'rejected']).withMessage('Status must be approved or rejected')
], validate, updateLeaveCancellationStatus);

router.get('/my', auth, getMyLeaves);
router.get('/team', auth, getTeamLeaves);
router.get('/calendar', auth, [
  query('fromDate').matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('From date must be in YYYY-MM-DD format'),
  query('toDate').matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('To date must be in YYYY-MM-DD format')
], validate, getLeaveCalendar);

router.patch('/:id/status', auth, [
  param('id').isMongoId().withMessage('Invalid leave ID'),
  body('status').isIn(['approved', 'rejected']).withMessage('Status must be approved or rejected')
], validate, updateLeaveStatus);

module.exports = router;
