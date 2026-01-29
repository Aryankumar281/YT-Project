const express = require('express');
const { authenticateToken } = require('../middleware/auth');
const playlistController = require('../controllers/playlistController');

const router = express.Router();

// Create a new playlist from YouTube URL
router.post('/', authenticateToken, playlistController.createPlaylist);

// Get all playlists for the authenticated user
router.get('/', authenticateToken, playlistController.getUserPlaylists);

// Get a specific playlist by ID
router.get('/:playlistId', authenticateToken, playlistController.getPlaylistById);

// Delete a playlist
router.delete('/:playlistId', authenticateToken, playlistController.deletePlaylist);

module.exports = router;