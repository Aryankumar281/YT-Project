const express = require('express');
const { authenticateToken } = require('../middleware/auth');
const { cacheMiddleware } = require('../middleware/cache');
const analyticsController = require('../controllers/analyticsController');

const router = express.Router();

// Get user analytics dashboard data
router.get('/dashboard', authenticateToken, cacheMiddleware(300), analyticsController.getUserAnalytics); // Cache for 5 minutes

// Get detailed analytics for a specific playlist
router.get('/playlist/:playlistId', authenticateToken, cacheMiddleware(300), analyticsController.getPlaylistAnalytics); // Cache for 5 minutes

// Get learning time statistics
router.get('/time-spent', authenticateToken, cacheMiddleware(300), analyticsController.getTimeSpentAnalytics); // Cache for 5 minutes

module.exports = router;