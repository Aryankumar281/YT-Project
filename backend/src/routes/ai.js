const express = require('express');
const { authenticateToken } = require('../middleware/auth');
const aiController = require('../controllers/aiController');

const router = express.Router();

// Ask AI a question about a specific video
router.post('/', authenticateToken, aiController.askAI);

// Get all queries for a specific video
router.get('/video/:videoId', authenticateToken, aiController.getVideoQueries);

// Get all queries for a specific playlist
router.get('/playlist/:playlistId', authenticateToken, aiController.getPlaylistQueries);

// Get all queries for the user
router.get('/', authenticateToken, aiController.getAllQueries);

module.exports = router;