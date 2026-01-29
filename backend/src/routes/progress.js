const express = require('express');
const { authenticateToken } = require('../middleware/auth');
const progressController = require('../controllers/progressController');

const router = express.Router();

// Get progress for a specific video
router.get('/:videoId', authenticateToken, progressController.getVideoProgress);

// Update progress for a specific video
router.put('/:videoId', authenticateToken, progressController.updateVideoProgress);

// Get progress for all videos in a playlist
router.get('/playlist/:playlistId', authenticateToken, progressController.getPlaylistProgress);

// Mark all videos in a playlist as completed
router.put('/playlist/:playlistId/mark-completed', authenticateToken, progressController.markPlaylistCompleted);

module.exports = router;