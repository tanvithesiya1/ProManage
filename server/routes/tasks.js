const express = require('express');
const { body, param, query } = require('express-validator');
const validate = require('../middleware/validate');
const {
  createTask,
  getTasks,
  updateTask,
  deleteTask,
  addTimeSession,
  getComments,
  addComment,
  deleteComment,
  uploadAttachments,
  deleteAttachment
} = require('../controllers/taskController');
const { auth } = require('../middleware/auth');
const constants = require('../config/constants');
const upload = require('../middleware/upload');

const router = express.Router();

const taskValidation = [
  body('title').trim().isLength({ min: 1, max: 100 }).withMessage('Title must be 1-100 characters'),
  body('dueDate').isISO8601().withMessage('Please enter a valid due date'),
  body('dueTime').matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Please enter a valid time (HH:MM)'),
  body('priority').optional().isIn(['low', 'medium', 'high']).withMessage('Priority must be low, medium, or high'),
  body('assignedTo').optional().isMongoId().withMessage('Invalid assigned user ID'),
  body('comments').optional().isArray().withMessage('Comments must be an array'),
  body('comments.*.text')
    .optional()
    .trim()
    .isLength({ min: 1, max: constants.COMMENT_MAX_LENGTH })
    .withMessage(`Comment must be 1-${constants.COMMENT_MAX_LENGTH} characters`)
];

const taskIdValidation = [
  param('id').isMongoId().withMessage('Invalid task ID')
];

const getTasksValidation = [
  query('assignedTo').optional().isMongoId().withMessage('Invalid assigned user ID'),
  query('status').optional().isIn(['pending', 'in-progress', 'completed']).withMessage('Invalid task status'),
  query('priority').optional().isIn(['low', 'medium', 'high']).withMessage('Invalid task priority'),
  query('startDate').optional().isISO8601().withMessage('Invalid startDate'),
  query('endDate').optional().isISO8601().withMessage('Invalid endDate'),
  query('page').optional().isInt({ min: 1 }).withMessage('page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('limit must be between 1 and 100')
];

const updateTaskValidation = [
  ...taskIdValidation,
  body('title').optional().trim().isLength({ min: 1, max: 100 }).withMessage('Title must be 1-100 characters'),
  body('dueDate').optional().isISO8601().withMessage('Please enter a valid due date'),
  body('dueTime').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Please enter a valid time (HH:MM)'),
  body('priority').optional().isIn(['low', 'medium', 'high']).withMessage('Priority must be low, medium, or high'),
  body('status').optional().isIn(['pending', 'in-progress', 'completed']).withMessage('Invalid task status'),
  body('assignedTo').optional().isMongoId().withMessage('Invalid assigned user ID')
];

const addTimeValidation = [
  ...taskIdValidation,
  body('startTime').isISO8601().withMessage('Invalid startTime'),
  body('endTime').isISO8601().withMessage('Invalid endTime'),
  body('duration').isNumeric().withMessage('Duration must be a number')
];

const commentValidation = [
  ...taskIdValidation,
  body('text')
    .trim()
    .isLength({ min: 1, max: constants.COMMENT_MAX_LENGTH })
    .withMessage(`Comment must be 1-${constants.COMMENT_MAX_LENGTH} characters`)
];

const commentIdValidation = [
  ...taskIdValidation,
  param('commentId').isMongoId().withMessage('Invalid comment ID')
];

const attachmentIdValidation = [
  ...taskIdValidation,
  param('attachmentId').isMongoId().withMessage('Invalid attachment ID')
];

router.post('/', auth, taskValidation, validate, createTask);
router.get('/', auth, getTasksValidation, validate, getTasks);
router.put('/:id', auth, updateTaskValidation, validate, updateTask);
router.delete('/:id', auth, taskIdValidation, validate, deleteTask);
router.post('/:id/time', auth, addTimeValidation, validate, addTimeSession);
router.get('/:id/comments', auth, taskIdValidation, validate, getComments);
router.post('/:id/comments', auth, commentValidation, validate, addComment);
router.delete('/:id/comments/:commentId', auth, commentIdValidation, validate, deleteComment);
router.post('/:id/attachments', auth, taskIdValidation, validate, upload.array('files', 5), uploadAttachments);
router.delete('/:id/attachments/:attachmentId', auth, attachmentIdValidation, validate, deleteAttachment);

module.exports = router;
