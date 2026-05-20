const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { getDashboardStats, getExperimentAnalytics } = require('../controllers/reportController');

router.use(protect);

router.get('/dashboard', getDashboardStats);
router.get('/analytics', getExperimentAnalytics);

module.exports = router;