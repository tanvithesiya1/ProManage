const express = require('express');
const { query } = require('express-validator');
const validate = require('../middleware/validate');
const { auth, authorize } = require('../middleware/auth');
const { getDailyAttendance } = require('../controllers/attendanceController');

const router = express.Router();

router.get('/daily', auth, authorize('boss', 'manager'), [
  query('date')
    .optional()
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage('Date must be in YYYY-MM-DD format')
], validate, getDailyAttendance);

module.exports = router;
