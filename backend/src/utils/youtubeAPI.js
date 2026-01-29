const axios = require('axios');

class YouTubeAPI {
  constructor() {
    this.apiKey = process.env.YOUTUBE_API_KEY;
    this.baseURL = 'https://www.googleapis.com/youtube/v3';
  }

  /**
   * Extract playlist ID from YouTube URL
   * @param {string} url - YouTube playlist URL
   * @returns {string|null} - Playlist ID or null if invalid
   */
  extractPlaylistId(url) {
    try {
      const parsedUrl = new URL(url);
      const playlistId = parsedUrl.searchParams.get('list');
      
      if (!playlistId) {
        // Try to match playlist ID from different URL formats
        const patterns = [
          /list=([^&]+)/,      // Standard URL format
          /\/lists\/([^?/]+)/, // Embedded player format
          /playlists\/([^?/]+)/ // Direct playlist format
        ];
        
        for (const pattern of patterns) {
          const match = url.match(pattern);
          if (match) {
            return match[1];
          }
        }
        
        return null;
      }
      
      return playlistId;
    } catch (error) {
      console.error('Error extracting playlist ID:', error);
      return null;
    }
  }

  /**
   * Get playlist details from YouTube API
   * @param {string} playlistId - YouTube playlist ID
   * @returns {Promise<Object>} - Playlist details
   */
  async getPlaylistDetails(playlistId) {
    try {
      const response = await axios.get(`${this.baseURL}/playlists`, {
        params: {
          part: 'snippet,contentDetails',
          id: playlistId,
          key: this.apiKey
        }
      });

      if (response.data.items && response.data.items.length > 0) {
        const playlist = response.data.items[0];
        return {
          id: playlist.id,
          title: playlist.snippet.title,
          description: playlist.snippet.description,
          thumbnailUrl: playlist.snippet.thumbnails.high?.url || playlist.snippet.thumbnails.default?.url,
          itemCount: playlist.contentDetails.itemCount
        };
      }

      throw new Error('Playlist not found or is private');
    } catch (error) {
      console.error('Error fetching playlist details:', error.response?.data || error.message);
      throw error;
    }
  }

  /**
   * Get all videos from a playlist
   * @param {string} playlistId - YouTube playlist ID
   * @param {string} nextPageToken - Token for pagination
   * @returns {Promise<Object>} - Videos and pagination info
   */
  async getPlaylistVideos(playlistId, nextPageToken = null) {
    try {
      const response = await axios.get(`${this.baseURL}/playlistItems`, {
        params: {
          part: 'snippet,contentDetails',
          playlistId: playlistId,
          maxResults: 50, // Max allowed by YouTube API
          pageToken: nextPageToken,
          key: this.apiKey
        }
      });

      const videos = response.data.items.map((item, index) => ({
        youtubeVideoId: item.snippet.resourceId.videoId,
        title: item.snippet.title,
        description: item.snippet.description,
        position: index,
        thumbnailUrl: item.snippet.thumbnails?.high?.url || item.snippet.thumbnails?.default?.url
      }));

      return {
        videos,
        nextPageToken: response.data.nextPageToken,
        totalResults: response.data.pageInfo.totalResults
      };
    } catch (error) {
      console.error('Error fetching playlist videos:', error.response?.data || error.message);
      throw error;
    }
  }

  /**
   * Get video details with batching to avoid API limits
   * @param {string|Array} videoIds - Video IDs (string or array)
   * @returns {Promise<Array>} - Array of video details
   */
  async getVideoDetails(videoIds) {
    try {
      const ids = Array.isArray(videoIds) ? videoIds : videoIds.split(',');
      const batchSize = 50; // YouTube API limit per request
      const results = [];

      // Process in batches to avoid hitting API limits
      for (let i = 0; i < ids.length; i += batchSize) {
        const batch = ids.slice(i, i + batchSize);
        
        const response = await axios.get(`${this.baseURL}/videos`, {
          params: {
            part: 'snippet,contentDetails,statistics',
            id: batch.join(','),
            key: this.apiKey
          }
        });

        const batchResults = response.data.items.map(item => ({
          id: item.id,
          title: item.snippet.title,
          description: item.snippet.description,
          duration: this.parseDuration(item.contentDetails.duration),
          thumbnailUrl: item.snippet.thumbnails?.high?.url || item.snippet.thumbnails?.default?.url,
          publishedAt: item.snippet.publishedAt
        }));

        results.push(...batchResults);
      }

      return results;
    } catch (error) {
      console.error('Error fetching video details:', error.response?.data || error.message);
      throw error;
    }
  }

  /**
   * Parse ISO 8601 duration to seconds
   * @param {string} isoDuration - ISO 8601 duration string
   * @returns {number} - Duration in seconds
   */
  parseDuration(isoDuration) {
    const regex = /P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/;
    const matches = isoDuration.match(regex);

    if (!matches) return 0;

    const [, days = 0, hours = 0, minutes = 0, seconds = 0] = matches.map(Number);
    return days * 86400 + hours * 3600 + minutes * 60 + seconds;
  }

  /**
   * Extract video ID from YouTube URL
   * @param {string} url - YouTube video URL
   * @returns {string|null} - Video ID or null if invalid
   */
  extractVideoId(url) {
    try {
      const parsedUrl = new URL(url);
      let videoId = parsedUrl.searchParams.get('v');
      
      if (!videoId) {
        // Match different URL formats
        const patterns = [
          /(?:youtube\.com\/watch\?v=|youtu.be\/)([^&\n?#]+)/,
          /youtube\.com\/embed\/([^"&?/\s]{11})/,
          /youtube\.com\/v\/([^"&?/\s]{11})/
        ];
        
        for (const pattern of patterns) {
          const match = url.match(pattern);
          if (match) {
            videoId = match[1];
            break;
          }
        }
      }
      
      return videoId;
    } catch (error) {
      console.error('Error extracting video ID:', error);
      return null;
    }
  }
}

module.exports = YouTubeAPI;