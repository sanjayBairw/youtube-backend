// controllers/youtubeController.js
const axios = require('axios');
require('dotenv').config();

// YouTube Data API v3 configuration
const YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY;
const YOUTUBE_API_URL = 'https://www.googleapis.com/youtube/v3';

// Search YouTube videos
const searchYouTubeVideos = async (params) => {
  try {
    const {
      query,
      maxResults = 20,
      pageToken,
      order = 'relevance',
      regionCode = 'IN',
      type = 'video'
    } = params;

    console.log('🔍 Searching YouTube API for:', query);

    const response = await axios.get(`${YOUTUBE_API_URL}/search`, {
      params: {
        part: 'snippet',
        q: query,
        maxResults,
        order,
        regionCode,
        type,
        pageToken,
        key: YOUTUBE_API_KEY
      }
    });

    return response.data;

  } catch (error) {
    console.error('❌ YouTube API Search Error:', error.response?.data || error.message);
    throw new Error(error.response?.data?.error?.message || 'YouTube API search failed');
  }
};

// Get trending videos
const getTrendingVideos = async (params) => {
  try {
    const {
      maxResults = 20,
      regionCode = 'IN',
      pageToken
    } = params;

    const response = await axios.get(`${YOUTUBE_API_URL}/videos`, {
      params: {
        part: 'snippet,contentDetails,statistics',
        chart: 'mostPopular',
        maxResults,
        regionCode,
        pageToken,
        key: YOUTUBE_API_KEY
      }
    });

    return response.data;

  } catch (error) {
    console.error('❌ YouTube API Trending Error:', error.response?.data || error.message);
    throw new Error(error.response?.data?.error?.message || 'Failed to get trending videos');
  }
};

// Get video details
const getVideoDetails = async (videoId) => {
  try {
    const response = await axios.get(`${YOUTUBE_API_URL}/videos`, {
      params: {
        part: 'snippet,contentDetails,statistics',
        id: videoId,
        key: YOUTUBE_API_KEY
      }
    });

    if (!response.data.items || response.data.items.length === 0) {
      throw new Error('Video not found');
    }

    return response.data.items[0];

  } catch (error) {
    console.error('❌ YouTube API Video Details Error:', error.response?.data || error.message);
    throw new Error(error.response?.data?.error?.message || 'Failed to get video details');
  }
};

// Get channel videos
const getChannelVideos = async (channelId, maxResults = 20, pageToken) => {
  try {
    // First get uploads playlist ID
    const channelResponse = await axios.get(`${YOUTUBE_API_URL}/channels`, {
      params: {
        part: 'contentDetails',
        id: channelId,
        key: YOUTUBE_API_KEY
      }
    });

    const uploadsPlaylistId = channelResponse.data.items[0]?.contentDetails?.relatedPlaylists?.uploads;

    if (!uploadsPlaylistId) {
      throw new Error('Channel uploads playlist not found');
    }

    // Get videos from uploads playlist
    const playlistResponse = await axios.get(`${YOUTUBE_API_URL}/playlistItems`, {
      params: {
        part: 'snippet,contentDetails',
        playlistId: uploadsPlaylistId,
        maxResults,
        pageToken,
        key: YOUTUBE_API_KEY
      }
    });

    return playlistResponse.data;

  } catch (error) {
    console.error('❌ YouTube API Channel Videos Error:', error.response?.data || error.message);
    throw new Error(error.response?.data?.error?.message || 'Failed to get channel videos');
  }
};

module.exports = {
  searchYouTubeVideos,
  getTrendingVideos,
  getVideoDetails,
  getChannelVideos
};