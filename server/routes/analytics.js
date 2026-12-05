const express = require('express');
const {
  getPersonalAnalytics,
  getOrganizationAnalytics
} = require('../controllers/analyticsController');
const { auth, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/personal', auth, getPersonalAnalytics);
router.get('/organization', auth, authorize('boss', 'manager'), getOrganizationAnalytics);

module.exports = router;