const { PrismaClient } = require('@prisma/client');
const { z } = require('zod');

const prisma = new PrismaClient();

// Validation schemas
const createNoteSchema = z.object({
  videoId: z.string().min(1, 'Video ID is required'),
  timestampSeconds: z.number().int().min(0, 'Timestamp must be a positive integer'),
  noteText: z.string().min(1, 'Note text is required').max(1000, 'Note text must be less than 1000 characters'),
});

const updateNoteSchema = z.object({
  timestampSeconds: z.number().int().min(0, 'Timestamp must be a positive integer').optional(),
  noteText: z.string().min(1, 'Note text is required').max(1000, 'Note text must be less than 1000 characters').optional(),
});

const notesController = {
  // Create a new note
  createNote: async (req, res) => {
    try {
      const parsedData = createNoteSchema.parse({
        ...req.body
      });
      
      const { videoId, timestampSeconds, noteText } = parsedData;
      const userId = req.userId;

      // Verify that the video exists
      const video = await prisma.video.findUnique({
        where: { id: videoId }
      });

      if (!video) {
        return res.status(404).json({ error: 'Video not found' });
      }

      // Create the note
      const note = await prisma.userNote.create({
        data: {
          userId,
          videoId,
          timestampSeconds,
          noteText,
        }
      });

      res.status(201).json({
        message: 'Note created successfully',
        note
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ 
          error: 'Validation failed', 
          details: error.errors 
        });
      }
      
      console.error('Error creating note:', error);
      res.status(500).json({ error: 'Failed to create note' });
    }
  },

  // Get all notes for a specific video
  getVideoNotes: async (req, res) => {
    try {
      const userId = req.userId;
      const { videoId } = req.params;

      // Verify that the video exists and belongs to a playlist the user has access to
      const video = await prisma.video.findUnique({
        where: { id: videoId },
        include: {
          playlist: true
        }
      });

      if (!video) {
        return res.status(404).json({ error: 'Video not found' });
      }

      const notes = await prisma.userNote.findMany({
        where: {
          userId,
          videoId
        },
        orderBy: {
          timestampSeconds: 'asc'
        }
      });

      res.json({ notes });
    } catch (error) {
      console.error('Error fetching video notes:', error);
      res.status(500).json({ error: 'Failed to fetch notes' });
    }
  },

  // Get all notes for a specific playlist
  getPlaylistNotes: async (req, res) => {
    try {
      const userId = req.userId;
      const { playlistId } = req.params;

      // Verify that the playlist exists and belongs to the user
      const playlist = await prisma.playlist.findFirst({
        where: {
          id: playlistId,
          userId
        }
      });

      if (!playlist) {
        return res.status(404).json({ error: 'Playlist not found or does not belong to user' });
      }

      // Get all videos in the playlist
      const videos = await prisma.video.findMany({
        where: { playlistId },
        select: { id: true }
      });

      const videoIds = videos.map(v => v.id);

      // Get all notes for these videos
      const notes = await prisma.userNote.findMany({
        where: {
          userId,
          videoId: { in: videoIds }
        },
        include: {
          video: {
            select: {
              id: true,
              title: true,
              youtubeVideoId: true
            }
          }
        },
        orderBy: {
          createdAt: 'desc'
        }
      });

      res.json({ notes });
    } catch (error) {
      console.error('Error fetching playlist notes:', error);
      res.status(500).json({ error: 'Failed to fetch playlist notes' });
    }
  },

  // Update a note
  updateNote: async (req, res) => {
    try {
      const { noteId } = req.params;
      const userId = req.userId;
      
      const parsedData = updateNoteSchema.parse(req.body);
      const { timestampSeconds, noteText } = parsedData;

      // Verify that the note exists and belongs to the user
      const note = await prisma.userNote.findFirst({
        where: {
          id: noteId,
          userId
        }
      });

      if (!note) {
        return res.status(404).json({ error: 'Note not found or does not belong to user' });
      }

      // Update the note
      const updatedNote = await prisma.userNote.update({
        where: {
          id: noteId
        },
        data: {
          timestampSeconds: timestampSeconds !== undefined ? timestampSeconds : undefined,
          noteText: noteText !== undefined ? noteText : undefined,
        }
      });

      res.json({
        message: 'Note updated successfully',
        note: updatedNote
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ 
          error: 'Validation failed', 
          details: error.errors 
        });
      }
      
      console.error('Error updating note:', error);
      res.status(500).json({ error: 'Failed to update note' });
    }
  },

  // Delete a note
  deleteNote: async (req, res) => {
    try {
      const { noteId } = req.params;
      const userId = req.userId;

      // Verify that the note exists and belongs to the user
      const note = await prisma.userNote.findFirst({
        where: {
          id: noteId,
          userId
        }
      });

      if (!note) {
        return res.status(404).json({ error: 'Note not found or does not belong to user' });
      }

      // Delete the note
      await prisma.userNote.delete({
        where: {
          id: noteId
        }
      });

      res.json({ message: 'Note deleted successfully' });
    } catch (error) {
      console.error('Error deleting note:', error);
      res.status(500).json({ error: 'Failed to delete note' });
    }
  },

  // Get all notes for the user
  getAllNotes: async (req, res) => {
    try {
      const userId = req.userId;
      const { page = 1, limit = 10, sortBy = 'createdAt', sortOrder = 'desc' } = req.query;

      const skip = (parseInt(page) - 1) * parseInt(limit);
      
      const notes = await prisma.userNote.findMany({
        where: {
          userId
        },
        include: {
          video: {
            select: {
              id: true,
              title: true,
              youtubeVideoId: true,
              playlist: {
                select: {
                  id: true,
                  title: true
                }
              }
            }
          }
        },
        skip: skip,
        take: parseInt(limit),
        orderBy: {
          [sortBy]: sortOrder
        }
      });

      // Get total count for pagination
      const totalCount = await prisma.userNote.count({
        where: { userId }
      });

      res.json({
        notes,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(totalCount / parseInt(limit)),
          totalItems: totalCount,
          itemsPerPage: parseInt(limit)
        }
      });
    } catch (error) {
      console.error('Error fetching all notes:', error);
      res.status(500).json({ error: 'Failed to fetch notes' });
    }
  }
};

module.exports = notesController;