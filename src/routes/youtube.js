// routes/youtube.js
const express = require('express');
const router = express.Router();
const { searchYouTubeVideos } = require('../controllers/youtubeController');

// ✅ FIXED ROUTE
router.get('/search', async (req, res) => {
  try {
    console.log('🔍 Search Request Query Params:', req.query);
    console.log('🔍 Full Request:', req.url);

    // ✅ CORRECT: Read from req.query for GET requests
    const {
      query,
      maxResults = 20,
      pageToken,
      order = 'relevance',
      regionCode = 'IN'
    } = req.query;

    console.log('🔍 Parsed Query:', query);

    // Fix the typo: "requuired" → "required"
    if (!query || query.trim() === '') {
      return res.status(400).json({
        success: false,
        error: 'Search query is required' // ✅ FIXED TYPO
      });
    }

    console.log('🔍 Calling YouTube API with:', query);

    // Call YouTube API
    const searchResults = await searchYouTubeVideos({
      query: query.trim(),
      maxResults: parseInt(maxResults),
      pageToken,
      order,
      regionCode
    });

    // Transform the response for your frontend
    const videos = searchResults.items.map(item => ({
      id: item.id.videoId,
      title: item.snippet.title,
      description: item.snippet.description,
      thumbnail: item.snippet.thumbnails.high.url,
      channelTitle: item.snippet.channelTitle,
      channelId: item.snippet.channelId,
      publishedAt: item.snippet.publishedAt
    }));

    res.status(200).json({
      success: true,
      videos: videos,
      nextPageToken: searchResults.nextPageToken,
      prevPageToken: searchResults.prevPageToken,
      totalResults: searchResults.pageInfo?.totalResults || 0
    });

  } catch (error) {
    console.error('❌ YouTube Search Error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'YouTube search failed'
    });
  }
});

module.exports = router;