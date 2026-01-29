const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

const analyticsController = {
  // Get user analytics dashboard data
  getUserAnalytics: async (req, res) => {
    try {
      const userId = req.userId;

      // Get total playlists count
      const totalPlaylists = await prisma.playlist.count({
        where: { userId }
      });

      // Get total videos across all playlists
      const totalVideos = await prisma.video.count({
        where: {
          playlist: {
            userId
          }
        }
      });

      // Get completed videos count
      const completedVideos = await prisma.userProgress.count({
        where: {
          userId,
          completed: true
        }
      });

      // Get total notes count
      const totalNotes = await prisma.userNote.count({
        where: { userId }
      });

      // Get total queries count
      const totalQueries = await prisma.userQuery.count({
        where: { userId }
      });

      // Calculate completion percentage
      const completionPercentage = totalVideos > 0 
        ? Math.round((completedVideos / totalVideos) * 100) 
        : 0;

      // Get recently added playlists (last 30 days)
      const recentPlaylists = await prisma.playlist.findMany({
        where: {
          userId,
          createdAt: {
            gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) // Last 30 days
          }
        },
        orderBy: {
          createdAt: 'desc'
        },
        take: 5
      });

      // Get recent activity (notes, queries, progress updates)
      const recentActivity = await prisma.userNote.findMany({
        where: {
          userId
        },
        orderBy: {
          createdAt: 'desc'
        },
        take: 5,
        include: {
          video: {
            select: {
              title: true,
              playlist: {
                select: {
                  title: true
                }
              }
            }
          }
        }
      });

      // Get progress statistics for each playlist
      const playlistProgress = await prisma.playlist.findMany({
        where: { userId },
        include: {
          _count: {
            select: {
              videos: true
            }
          },
          videos: {
            include: {
              progresses: {
                where: {
                  userId,
                  completed: true
                }
              }
            }
          }
        }
      });

      const playlistProgressStats = playlistProgress.map(playlist => {
        const completedVideosCount = playlist.videos.reduce((acc, video) => 
          acc + video.progresses.length, 0);
        
        return {
          id: playlist.id,
          title: playlist.title,
          totalVideos: playlist._count.videos,
          completedVideos: completedVideosCount,
          completionPercentage: playlist._count.videos > 0 
            ? Math.round((completedVideosCount / playlist._count.videos) * 100) 
            : 0
        };
      });

      res.json({
        summary: {
          totalPlaylists,
          totalVideos,
          completedVideos,
          totalNotes,
          totalQueries,
          completionPercentage
        },
        recent: {
          playlists: recentPlaylists,
          activity: recentActivity
        },
        progress: {
          byPlaylist: playlistProgressStats
        }
      });
    } catch (error) {
      console.error('Error fetching user analytics:', error);
      res.status(500).json({ error: 'Failed to fetch analytics' });
    }
  },

  // Get detailed analytics for a specific playlist
  getPlaylistAnalytics: async (req, res) => {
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

      // Get all videos in the playlist
      const videos = await prisma.video.findMany({
        where: { playlistId },
        include: {
          progresses: {
            where: { userId }
          },
          _count: {
            select: {
              notes: {
                where: { userId }
              },
              queries: {
                where: { userId }
              }
            }
          }
        }
      });

      // Calculate video-level analytics
      const videoAnalytics = videos.map(video => {
        const progress = video.progresses[0] || null;
        return {
          id: video.id,
          title: video.title,
          duration: video.duration,
          completed: progress?.completed || false,
          lastPosition: progress?.lastPosition || 0,
          notesCount: video._count.notes,
          queriesCount: video._count.queries,
          completionPercentage: video.duration > 0 
            ? Math.min(100, Math.round(((progress?.lastPosition || 0) / video.duration) * 100)) 
            : 0
        };
      });

      // Calculate overall playlist statistics
      const totalVideos = videos.length;
      const completedVideos = videoAnalytics.filter(v => v.completed).length;
      const totalNotes = videoAnalytics.reduce((sum, v) => sum + v.notesCount, 0);
      const totalQueries = videoAnalytics.reduce((sum, v) => sum + v.queriesCount, 0);
      const avgCompletionPercentage = videoAnalytics.length > 0
        ? Math.round(videoAnalytics.reduce((sum, v) => sum + v.completionPercentage, 0) / videoAnalytics.length)
        : 0;

      // Get engagement timeline (notes and queries over time)
      const engagementTimeline = await prisma.userNote.groupBy({
        by: ['createdAt'],
        where: {
          userId,
          video: {
            playlistId
          }
        },
        _count: true,
      });

      res.json({
        playlist: {
          id: playlist.id,
          title: playlist.title,
          totalVideos,
          completedVideos,
          totalNotes,
          totalQueries,
          completionPercentage: totalVideos > 0 
            ? Math.round((completedVideos / totalVideos) * 100) 
            : 0,
          avgCompletionPercentage
        },
        videos: videoAnalytics,
        engagement: {
          timeline: engagementTimeline
        }
      });
    } catch (error) {
      console.error('Error fetching playlist analytics:', error);
      res.status(500).json({ error: 'Failed to fetch playlist analytics' });
    }
  },

  // Get learning time statistics
  getTimeSpentAnalytics: async (req, res) => {
    try {
      const userId = req.userId;
      
      // This would typically be calculated based on actual watch time
      // For now, we'll estimate based on progress and video duration
      const userProgress = await prisma.userProgress.findMany({
        where: {
          userId
        },
        include: {
          video: {
            select: {
              duration: true
            }
          }
        }
      });

      // Calculate estimated time spent
      const totalTimeSpent = userProgress.reduce((sum, progress) => {
        // Use either last position or full duration if completed
        const timeForVideo = progress.completed 
          ? progress.video.duration 
          : Math.min(progress.lastPosition, progress.video.duration);
        return sum + timeForVideo;
      }, 0);

      // Time spent by day (last 30 days)
      const dailyTimeSpent = await prisma.userProgress.groupBy({
        by: ['updatedAt'],
        where: {
          userId,
          updatedAt: {
            gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) // Last 30 days
          }
        },
        _sum: {
          lastPosition: true
        }
      });

      res.json({
        totalTimeSpent,
        dailyTimeSpent: dailyTimeSpent.map(record => ({
          date: record.updatedAt.toISOString().split('T')[0],
          timeSpent: record._sum.lastPosition || 0
        })),
        avgTimePerSession: userProgress.length > 0 
          ? Math.round(totalTimeSpent / userProgress.length) 
          : 0
      });
    } catch (error) {
      console.error('Error fetching time spent analytics:', error);
      res.status(500).json({ error: 'Failed to fetch time spent analytics' });
    }
  }
};

module.exports = analyticsController;