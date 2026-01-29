const { PrismaClient } = require('@prisma/client');
const { z } = require('zod');
const OpenAI = require('openai');
const YouTubeTranscript = require('youtube-transcript');

const prisma = new PrismaClient();

// Initialize OpenAI
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Validation schemas
const askQuestionSchema = z.object({
  videoId: z.string().min(1, 'Video ID is required'),
  queryText: z.string().min(1, 'Query text is required').max(1000, 'Query text must be less than 1000 characters'),
  timestampSeconds: z.number().int().min(0).optional(),
});

const aiController = {
  // Ask AI a question about a specific video
  askAI: async (req, res) => {
    try {
      const parsedData = askQuestionSchema.parse(req.body);
      const { videoId, queryText, timestampSeconds } = parsedData;
      const userId = req.userId;

      // Verify that the video exists
      const video = await prisma.video.findUnique({
        where: { id: videoId }
      });

      if (!video) {
        return res.status(404).json({ error: 'Video not found' });
      }

      // Get the video transcript
      let transcript = '';
      try {
        const transcriptData = await YouTubeTranscript.fetchTranscript(video.youtubeVideoId);
        transcript = transcriptData.map(item => item.text).join(' ');
      } catch (transcriptError) {
        console.warn(`Could not fetch transcript for video ${video.youtubeVideoId}:`, transcriptError.message);
        // If transcript is not available, we can still process the query
        transcript = `No transcript available for video "${video.title}". The user has asked: ${queryText}`;
      }

      // Prepare the prompt for OpenAI
      const prompt = `You are an educational assistant helping users understand YouTube video content. 
      The video title is: "${video.title}"
      The video description is: "${video.description || 'No description provided'}"
      
      Video transcript (if available):
      "${transcript.substring(0, 3000)}"  // Limit transcript to avoid token limits
      
      The user has a question about this video:
      "${queryText}"
      
      Please provide a helpful, accurate response to the user's question based on the video content. 
      Keep your response concise and focused on the question.`;

      // Call OpenAI API
      const completion = await openai.chat.completions.create({
        model: 'gpt-3.5-turbo',
        messages: [
          { role: 'system', content: 'You are an educational assistant helping users understand YouTube video content.' },
          { role: 'user', content: prompt }
        ],
        max_tokens: 500,
        temperature: 0.7,
      });

      const aiResponse = completion.choices[0].message.content.trim();

      // Save the query and response to the database
      const userQuery = await prisma.userQuery.create({
        data: {
          userId,
          videoId,
          queryText,
          aiResponse,
          timestampSeconds: timestampSeconds || null,
        }
      });

      res.json({
        message: 'AI response generated successfully',
        query: userQuery
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ 
          error: 'Validation failed', 
          details: error.errors 
        });
      }
      
      console.error('Error in AI query:', error);
      
      if (error.response?.status === 429) {
        return res.status(429).json({ error: 'Rate limit exceeded. Please try again later.' });
      }
      
      if (error.response?.status === 401) {
        return res.status(401).json({ error: 'Invalid API key for AI service' });
      }
      
      res.status(500).json({ error: 'Failed to process AI query', details: error.message });
    }
  },

  // Get all queries for a specific video
  getVideoQueries: async (req, res) => {
    try {
      const userId = req.userId;
      const { videoId } = req.params;

      // Verify that the video exists
      const video = await prisma.video.findUnique({
        where: { id: videoId }
      });

      if (!video) {
        return res.status(404).json({ error: 'Video not found' });
      }

      const queries = await prisma.userQuery.findMany({
        where: {
          userId,
          videoId
        },
        orderBy: {
          createdAt: 'desc'
        }
      });

      res.json({ queries });
    } catch (error) {
      console.error('Error fetching video queries:', error);
      res.status(500).json({ error: 'Failed to fetch queries' });
    }
  },

  // Get all queries for a specific playlist
  getPlaylistQueries: async (req, res) => {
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

      // Get all queries for these videos
      const queries = await prisma.userQuery.findMany({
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

      res.json({ queries });
    } catch (error) {
      console.error('Error fetching playlist queries:', error);
      res.status(500).json({ error: 'Failed to fetch playlist queries' });
    }
  },

  // Get all queries for the user
  getAllQueries: async (req, res) => {
    try {
      const userId = req.userId;
      const { page = 1, limit = 10, sortBy = 'createdAt', sortOrder = 'desc' } = req.query;

      const skip = (parseInt(page) - 1) * parseInt(limit);
      
      const queries = await prisma.userQuery.findMany({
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
      const totalCount = await prisma.userQuery.count({
        where: { userId }
      });

      res.json({
        queries,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(totalCount / parseInt(limit)),
          totalItems: totalCount,
          itemsPerPage: parseInt(limit)
        }
      });
    } catch (error) {
      console.error('Error fetching all queries:', error);
      res.status(500).json({ error: 'Failed to fetch queries' });
    }
  }
};

module.exports = aiController;