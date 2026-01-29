const { PrismaClient } = require('@prisma/client');
const YouTubeAPI = require('../utils/youtubeAPI');
const { z } = require('zod');

const prisma = new PrismaClient();
const youtubeAPI = new YouTubeAPI();

// Validation schemas
const createPlaylistSchema = z.object({
  url: z.string().url('Invalid URL format'),
});

const playlistController = {
  // Create a new playlist from YouTube URL
  createPlaylist: async (req, res) => {
    try {
      const parsedData = createPlaylistSchema.parse({ url: req.body.url });
      const { url } = parsedData;
      const userId = req.userId;

      // Extract playlist ID from URL
      const playlistId = youtubeAPI.extractPlaylistId(url);
      if (!playlistId) {
        return res.status(400).json({ error: 'Invalid YouTube playlist URL' });
      }

      // Check if playlist already exists in our database
      // Only check for non-custom playlists
      let existingPlaylist = null;
      if (!playlistId.startsWith('custom_')) {
        existingPlaylist = await prisma.playlist.findUnique({
          where: { youtubePlaylistId: playlistId }
        });
      
        if (existingPlaylist) {
          return res.status(409).json({ error: 'Playlist already imported' });
        }
      }

      // If this is a custom playlist, return an error since this endpoint is only for YouTube playlists
      if (playlistId.startsWith('custom_')) {
        return res.status(400).json({ error: 'Use the custom playlists endpoint to create custom playlists' });
      }

      // Fetch playlist details from YouTube
      const playlistDetails = await youtubeAPI.getPlaylistDetails(playlistId);
      
      // Create playlist in database
      const playlist = await prisma.playlist.create({
        data: {
          youtubePlaylistId: playlistId,
          title: playlistDetails.title,
          description: playlistDetails.description,
          thumbnailUrl: playlistDetails.thumbnailUrl,
          userId: userId,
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

      // Fetch and save all videos in the playlist
      let nextPageToken = null;
      let allVideos = [];

      do {
        const videoData = await youtubeAPI.getPlaylistVideos(playlistId, nextPageToken);
        allVideos = [...allVideos, ...videoData.videos];
        nextPageToken = videoData.nextPageToken;
      } while (nextPageToken);

      // Get detailed video information
      const videoIds = allVideos.map(video => video.youtubeVideoId);
      const detailedVideos = await youtubeAPI.getVideoDetails(videoIds);

      // Create videos in database
      for (let i = 0; i < allVideos.length; i++) {
        const video = allVideos[i];
        const detailedVideo = detailedVideos.find(v => v.id === video.youtubeVideoId);

        await prisma.video.create({
          data: {
            youtubeVideoId: video.youtubeVideoId,
            title: detailedVideo?.title || video.title,
            description: detailedVideo?.description || video.description,
            position: i,
            duration: detailedVideo?.duration || 0,
            thumbnailUrl: detailedVideo?.thumbnailUrl || video.thumbnailUrl,
            playlistId: playlist.id,
          }
        });
      }

      // Return the created playlist with video count
      const playlistWithCount = await prisma.playlist.findUnique({
        where: { id: playlist.id },
        include: {
          videos: {
            select: {
              id: true
            }
          }
        }
      });

      res.status(201).json({
        message: 'Playlist imported successfully',
        playlist: {
          ...playlist,
          videoCount: playlistWithCount.videos.length
        }
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ 
          error: 'Validation failed', 
          details: error.errors 
        });
      }
      
      console.error('Error creating playlist:', error);
      
      if (error.message.includes('Invalid YouTube playlist URL')) {
        return res.status(400).json({ error: error.message });
      }
      
      if (error.message.includes('Playlist not found')) {
        return res.status(404).json({ error: error.message });
      }
      
      res.status(500).json({ error: 'Failed to import playlist', details: error.message });
    }
  },

  // Get all playlists for a user
  getUserPlaylists: async (req, res) => {
    try {
      const userId = req.userId;
      const { page = 1, limit = 10 } = req.query;

      const skip = (parseInt(page) - 1) * parseInt(limit);
      
      const playlists = await prisma.playlist.findMany({
        where: { userId },
        include: {
          videos: {
            select: {
              id: true
            }
          },
          _count: {
            select: {
              videos: true
            }
          }
        },
        skip: skip,
        take: parseInt(limit),
        orderBy: {
          createdAt: 'desc'
        }
      });

      // Calculate progress for each playlist
      const playlistsWithProgress = await Promise.all(playlists.map(async (playlist) => {
        const progressStats = await prisma.userProgress.count({
          where: {
            userId,
            video: {
              playlistId: playlist.id
            },
            completed: true
          }
        });

        return {
          ...playlist,
          progress: {
            completed: progressStats,
            total: playlist._count.videos,
            percentage: Math.round((progressStats / playlist._count.videos) * 100) || 0
          }
        };
      }));

      // Get total count for pagination
      const totalCount = await prisma.playlist.count({
        where: { userId }
      });

      res.json({
        playlists: playlistsWithProgress,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(totalCount / parseInt(limit)),
          totalItems: totalCount,
          itemsPerPage: parseInt(limit)
        }
      });
    } catch (error) {
      console.error('Error fetching user playlists:', error);
      res.status(500).json({ error: 'Failed to fetch playlists' });
    }
  },

  // Get a specific playlist by ID
  getPlaylistById: async (req, res) => {
    try {
      const { playlistId } = req.params;
      const userId = req.userId;

      const playlist = await prisma.playlist.findFirst({
        where: {
          id: playlistId,
          userId
        },
        include: {
          user: {
            select: {
              id: true,
              name: true
            }
          },
          videos: {
            orderBy: {
              position: 'asc'
            }
          }
        }
      });

      if (!playlist) {
        return res.status(404).json({ error: 'Playlist not found or does not belong to user' });
      }

      // Get progress for each video in the playlist
      const playlistWithProgress = await prisma.playlist.findFirst({
        where: {
          id: playlistId,
          userId
        },
        include: {
          videos: {
            orderBy: {
              position: 'asc'
            },
            include: {
              progresses: {
                where: {
                  userId: userId
                }
              }
            }
          }
        }
      });

      // Format the response with progress information
      const formattedPlaylist = {
        ...playlistWithProgress,
        videos: playlistWithProgress.videos.map(video => ({
          ...video,
          progress: video.progresses[0] || null
        }))
      };

      res.json({ playlist: formattedPlaylist });
    } catch (error) {
      console.error('Error fetching playlist:', error);
      res.status(500).json({ error: 'Failed to fetch playlist' });
    }
  },

  // Delete a playlist
  deletePlaylist: async (req, res) => {
    try {
      const { playlistId } = req.params;
      const userId = req.userId;

      // Verify that the playlist belongs to the user
      const playlist = await prisma.playlist.findFirst({
        where: {
          id: playlistId,
          userId
        }
      });

      if (!playlist) {
        return res.status(404).json({ error: 'Playlist not found or does not belong to user' });
      }

      // Delete all related records (videos, progress, notes, queries)
      await prisma.$transaction(async (tx) => {
        // Get all video IDs in this playlist
        const videos = await tx.video.findMany({
          where: { playlistId: playlistId },
          select: { id: true }
        });

        const videoIds = videos.map(video => video.id);

        // Delete all related records
        await tx.userProgress.deleteMany({
          where: { videoId: { in: videoIds } }
        });

        await tx.userNote.deleteMany({
          where: { videoId: { in: videoIds } }
        });

        await tx.userQuery.deleteMany({
          where: { videoId: { in: videoIds } }
        });

        // Delete videos
        await tx.video.deleteMany({
          where: { playlistId: playlistId }
        });

        // Finally, delete the playlist
        await tx.playlist.delete({
          where: { id: playlistId }
        });
      });

      res.json({ message: 'Playlist deleted successfully' });
    } catch (error) {
      console.error('Error deleting playlist:', error);
      res.status(500).json({ error: 'Failed to delete playlist' });
    }
  }
};

module.exports = playlistController;