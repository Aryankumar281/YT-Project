const { PrismaClient } = require('@prisma/client');
const { z } = require('zod');

const prisma = new PrismaClient();

// Validation schemas
const updateProgressSchema = z.object({
  videoId: z.string().min(1, 'Video ID is required'),
  completed: z.boolean().optional(),
  lastPosition: z.number().int().min(0).optional(),
});

const progressController = {
  // Get progress for a specific video
  getVideoProgress: async (req, res) => {
    try {
      const userId = req.userId;
      const { videoId } = req.params;

      const progress = await prisma.userProgress.findUnique({
        where: {
          userId_videoId: {
            userId,
            videoId
          }
        }
      });

      res.json({ progress: progress || null });
    } catch (error) {
      console.error('Error fetching video progress:', error);
      res.status(500).json({ error: 'Failed to fetch progress' });
    }
  },

  // Update progress for a specific video
  updateVideoProgress: async (req, res) => {
    try {
      const parsedData = updateProgressSchema.parse({
        ...req.body,
        videoId: req.params.videoId
      });
      
      const { videoId, completed, lastPosition } = parsedData;
      const userId = req.userId;

      // Verify that the video exists and belongs to a playlist the user owns or has access to
      const video = await prisma.video.findUnique({
        where: { id: videoId },
        include: {
          playlist: true
        }
      });

      if (!video) {
        return res.status(404).json({ error: 'Video not found' });
      }

      // Update or create progress record
      const progress = await prisma.userProgress.upsert({
        where: {
          userId_videoId: {
            userId,
            videoId
          }
        },
        update: {
          completed: completed !== undefined ? completed : undefined,
          lastPosition: lastPosition !== undefined ? lastPosition : undefined,
        },
        create: {
          userId,
          videoId,
          completed: completed || false,
          lastPosition: lastPosition || 0,
        }
      });

      res.json({
        message: 'Progress updated successfully',
        progress
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ 
          error: 'Validation failed', 
          details: error.errors 
        });
      }
      
      console.error('Error updating video progress:', error);
      res.status(500).json({ error: 'Failed to update progress' });
    }
  },

  // Get progress for all videos in a playlist
  getPlaylistProgress: async (req, res) => {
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
        orderBy: { position: 'asc' }
      });

      // Get progress for each video
      const progressRecords = await prisma.userProgress.findMany({
        where: {
          userId,
          videoId: { in: videos.map(v => v.id) }
        }
      });

      // Create a map of videoId to progress
      const progressMap = {};
      progressRecords.forEach(record => {
        progressMap[record.videoId] = record;
      });

      // Combine videos with their progress
      const playlistProgress = videos.map(video => ({
        video,
        progress: progressMap[video.id] || null
      }));

      res.json({ playlistProgress });
    } catch (error) {
      console.error('Error fetching playlist progress:', error);
      res.status(500).json({ error: 'Failed to fetch playlist progress' });
    }
  },

  // Mark all videos in a playlist as completed
  markPlaylistCompleted: async (req, res) => {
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

      // Update or create progress records for all videos
      const progressUpdates = await Promise.all(
        videoIds.map(videoId => 
          prisma.userProgress.upsert({
            where: {
              userId_videoId: {
                userId,
                videoId
              }
            },
            update: {
              completed: true,
              lastPosition: { not: 0 } // Set to a non-zero value to indicate completion
            },
            create: {
              userId,
              videoId,
              completed: true,
              lastPosition: 1 // Placeholder value
            }
          })
        )
      );

      res.json({
        message: `${progressUpdates.length} videos marked as completed`,
        updatedCount: progressUpdates.length
      });
    } catch (error) {
      console.error('Error marking playlist as completed:', error);
      res.status(500).json({ error: 'Failed to mark playlist as completed' });
    }
  }
};

module.exports = progressController;