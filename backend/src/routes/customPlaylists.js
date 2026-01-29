const express = require('express');
const { authenticateToken } = require('../middleware/auth');
const customPlaylistController = require('../controllers/customPlaylistController');

const router = express.Router();

// Create a new custom playlist
router.post('/', authenticateToken, customPlaylistController.createCustomPlaylist);

// Add a video to a custom playlist
router.post('/:playlistId/videos', authenticateToken, customPlaylistController.addVideoToPlaylist);

// Remove a video from a custom playlist
router.delete('/:playlistId/videos/:videoId', authenticateToken, customPlaylistController.removeVideoFromPlaylist);

// Reorder videos in a playlist
router.put('/:playlistId/reorder', authenticateToken, customPlaylistController.reorderVideos);

module.exports = router;