const { PrismaClient } = require('@prisma/client');
const YouTubeAPI = require('../utils/youtubeAPI');
const { z } = require('zod');

const prisma = new PrismaClient();
const youtubeAPI = new YouTubeAPI();

// Validation schemas
const createCustomPlaylistSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  description: z.string().optional(),
});

const addVideoToPlaylistSchema = z.object({
  playlistId: z.string().min(1, 'Playlist ID is required'),
  youtubeVideoId: z.string().min(1, 'YouTube video ID is required'),
  title: z.string().min(1, 'Video title is required'),
  description: z.string().optional(),
  position: z.number().int().nonnegative().optional(),
});

const customPlaylistController = {
  // Create a new custom playlist
  createCustomPlaylist: async (req, res) => {
    try {
      const parsedData = createCustomPlaylistSchema.parse(req.body);
      const { title, description } = parsedData;
      const userId = req.userId;

      // Verify that the user exists
      const user = await prisma.user.findUnique({
        where: { id: userId }
      });
      
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }
      
      // Create the custom playlist
      const playlist = await prisma.playlist.create({
        data: {
          title,
          description: description || '',
          userId,
          youtubePlaylistId: `custom_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`, // Custom identifier
        },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              name: true
            }
          }
        }
      });

      res.status(201).json({
        message: 'Custom playlist created successfully',
        playlist
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ 
          error: 'Validation failed', 
          details: error.errors 
        });
      }
      
      console.error('Error creating custom playlist:', error);
      res.status(500).json({ error: 'Failed to create custom playlist' });
    }
  },

  // Add a video to a custom playlist
  addVideoToPlaylist: async (req, res) => {
    try {
      const parsedData = addVideoToPlaylistSchema.parse(req.body);
      const { playlistId, youtubeVideoId, title, description, position } = parsedData;
      const userId = req.userId;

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

      // Get the highest position in the playlist to assign the next position
      const highestPosition = await prisma.video.aggregate({
        where: { playlistId },
        _max: { position: true }
      });

      const newPosition = position !== undefined ? position : (highestPosition._max.position || -1) + 1;

      let detailedVideo = null;
      
      try {
        // Get detailed video information from YouTube API
        const detailedVideos = await youtubeAPI.getVideoDetails([youtubeVideoId]);
        detailedVideo = detailedVideos[0];
      } catch (error) {
        console.warn('Failed to fetch video details from YouTube API:', error.message);
        // Continue with default values if YouTube API fails
      }

      // Add the video to the playlist
      const video = await prisma.video.create({
        data: {
          youtubeVideoId,
          title: detailedVideo?.title || title || `Video ${Date.now()}`,
          description: detailedVideo?.description || description || '',
          position: newPosition,
          duration: detailedVideo?.duration || 0,
          thumbnailUrl: detailedVideo?.thumbnailUrl || `https://img.youtube.com/vi/${youtubeVideoId}/hqdefault.jpg`,
          playlistId,
        }
      });

      res.status(201).json({
        message: 'Video added to playlist successfully',
        video
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ 
          error: 'Validation failed', 
          details: error.errors 
        });
      }
      
      console.error('Error adding video to playlist:', error);
      res.status(500).json({ error: 'Failed to add video to playlist' });
    }
  },

  // Remove a video from a custom playlist
  removeVideoFromPlaylist: async (req, res) => {
    try {
      const { playlistId, videoId } = req.params;
      const userId = req.userId;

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

      // Verify that the video belongs to this playlist
      const video = await prisma.video.findFirst({
        where: {
          id: videoId,
          playlistId
        }
      });

      if (!video) {
        return res.status(404).json({ error: 'Video not found in this playlist' });
      }

      // Remove the video
      await prisma.video.delete({
        where: { id: videoId }
      });

      // Update positions of remaining videos
      const remainingVideos = await prisma.video.findMany({
        where: { playlistId },
        orderBy: { position: 'asc' }
      });

      for (let i = 0; i < remainingVideos.length; i++) {
        await prisma.video.update({
          where: { id: remainingVideos[i].id },
          data: { position: i }
        });
      }

      res.json({ message: 'Video removed from playlist successfully' });
    } catch (error) {
      console.error('Error removing video from playlist:', error);
      res.status(500).json({ error: 'Failed to remove video from playlist' });
    }
  },

  // Reorder videos in a playlist
  reorderVideos: async (req, res) => {
    try {
      const { playlistId } = req.params;
      const { videoOrder } = req.body; // Array of video IDs in desired order
      const userId = req.userId;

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

      // Verify that all videos belong to this playlist
      const videos = await prisma.video.findMany({
        where: {
          id: { in: videoOrder },
          playlistId
        }
      });

      if (videos.length !== videoOrder.length) {
        return res.status(400).json({ error: 'Some videos do not belong to this playlist' });
      }

      // Update positions based on the new order
      for (let i = 0; i < videoOrder.length; i++) {
        await prisma.video.update({
          where: { id: videoOrder[i] },
          data: { position: i }
        });
      }

      res.json({ message: 'Playlist reordered successfully' });
    } catch (error) {
      console.error('Error reordering videos:', error);
      res.status(500).json({ error: 'Failed to reorder videos' });
    }
  }
};

module.exports = customPlaylistController;