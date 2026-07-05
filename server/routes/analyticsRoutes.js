const express = require('express');
const router = express.Router();
const analyticsController = require('../controllers/analyticsController');
const authMiddleware = require('../middleware/authMiddleware');

router.get('/overview', authMiddleware, analyticsController.getOverview);
router.get('/trend', authMiddleware, analyticsController.getTrend);
router.get('/:id', authMiddleware, analyticsController.getUrlAnalytics);

module.exports = router;
