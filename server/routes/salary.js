const express = require('express');
const { param, query } = require('express-validator');
const validate = require('../middleware/validate');
const { auth } = require('../middleware/auth');
const {
  getSalarySummary,
  getTeamSalarySummaries,
  getSalaryTrend,
  getSalaryRules,
  saveSalaryRules
} = require('../controllers/salaryController');

const router = express.Router();

router.get('/rules', auth, getSalaryRules);
router.put('/rules', auth, saveSalaryRules);

router.get('/team', auth, [
  query('month').optional().matches(/^\d{4}-\d{2}$/).withMessage('Month must be in YYYY-MM format')
], validate, getTeamSalarySummaries);

router.get('/:userId', auth, [
  param('userId').isMongoId().withMessage('Invalid user ID'),
  query('month').optional().matches(/^\d{4}-\d{2}$/).withMessage('Month must be in YYYY-MM format')
], validate, getSalarySummary);

router.get('/:userId/trend', auth, [
  param('userId').isMongoId().withMessage('Invalid user ID'),
  query('month').optional().matches(/^\d{4}-\d{2}$/).withMessage('Month must be in YYYY-MM format'),
  query('months').optional().isInt({ min: 1, max: 12 }).withMessage('Months must be between 1 and 12')
], validate, getSalaryTrend);

module.exports = router;
