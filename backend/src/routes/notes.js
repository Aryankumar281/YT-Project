const express = require('express');
const { authenticateToken } = require('../middleware/auth');
const notesController = require('../controllers/notesController');

const router = express.Router();

// Create a new note
router.post('/', authenticateToken, notesController.createNote);

// Get all notes for a specific video
router.get('/video/:videoId', authenticateToken, notesController.getVideoNotes);

// Get all notes for a specific playlist
router.get('/playlist/:playlistId', authenticateToken, notesController.getPlaylistNotes);

// Get all notes for the user
router.get('/', authenticateToken, notesController.getAllNotes);

// Update a note
router.put('/:noteId', authenticateToken, notesController.updateNote);

// Delete a note
router.delete('/:noteId', authenticateToken, notesController.deleteNote);

module.exports = router;