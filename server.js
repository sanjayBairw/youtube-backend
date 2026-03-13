const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const axios = require('axios');

const app = express();

// ======================
// MIDDLEWARE - FIXED ORDER
// ======================
// Body parsing MUST come before routes
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false
}));

app.use(cors({
  origin: ['http://localhost:3000', 'http://192.168.1.194:3000', 'http://10.0.2.2:3000', 'http://192.168.1.194:8080'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// ======================
// EXTENSIVE DEBUG MIDDLEWARE
// ======================
app.use((req, res, next) => {
  console.log('\n════════════════════════════════════════════════════════════');
  console.log(`📥 ${new Date().toISOString()} ${req.method} ${req.originalUrl}`);
  console.log('📥 Raw URL:', req.url);
  console.log('📥 Query Parameters:', JSON.stringify(req.query, null, 2));
  console.log('📥 Query Keys:', Object.keys(req.query));
  console.log('📥 Has "query" param?', 'query' in req.query);
  console.log('📥 Has "q" param?', 'q' in req.query);

  // Check raw query string
  const rawQuery = req._parsedUrl?.query || '';
  console.log('📥 Raw query string:', rawQuery);

  // Parse manually to debug
  if (rawQuery) {
    const params = new URLSearchParams(rawQuery);
    console.log('📥 Manual parse - query:', params.get('query'));
    console.log('📥 Manual parse - q:', params.get('q'));
  }

  console.log('════════════════════════════════════════════════════════════\n');
  next();
});

// ======================
// YOUTUBE API CONFIGURATION
// ======================
const YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY || 'AIzaSyBNyDb3gE_bJnq4kWe0fPWFPaX-03bmZVg';
const YOUTUBE_API_URL = 'https://www.googleapis.com/youtube/v3';

console.log('YouTube API Key loaded:', YOUTUBE_API_KEY ? 'Yes (First 10 chars: ' + YOUTUBE_API_KEY.substring(0, 10) + '...)' : 'No');

// ======================
// TEST ENDPOINTS FIRST
// ======================

// Test 1: Basic parameter test
app.get('/api/test-params', (req, res) => {
  console.log('🧪 TEST PARAMS called');
  res.json({
    success: true,
    message: 'Parameter test',
    query: req.query.query,
    q: req.query.q,
    allParams: req.query,
    rawUrl: req.url,
    hasQueryParam: 'query' in req.query,
    hasQParam: 'q' in req.query
  });
});

// Test 2: Simple echo
app.get('/api/echo', (req, res) => {
  res.json({
    success: true,
    echo: req.query,
    headers: req.headers,
    method: req.method
  });
});

// ======================
// WORKING SEARCH ENDPOINT (ULTRA SIMPLE)
// ======================

app.get('/api/youtube/search', async (req, res) => {
  console.log('🎯 MAIN SEARCH ENDPOINT CALLED');

  // DEBUG: Log everything
  console.log('🔍 Request object keys:', Object.keys(req));
  console.log('🔍 Query object:', req.query);
  console.log('🔍 Query object type:', typeof req.query);
  console.log('🔍 Is query object empty?', Object.keys(req.query).length === 0);

  // Try to get query from multiple possible parameter names
  let searchQuery = req.query.query || req.query.q || req.query.search || req.query.term;

  console.log('🔍 Extracted search query:', searchQuery);
  console.log('🔍 Search query type:', typeof searchQuery);
  console.log('🔍 Search query length:', searchQuery?.length);

  // If still no query, check if query object itself is the query
  if (!searchQuery && Object.keys(req.query).length === 1) {
    const firstKey = Object.keys(req.query)[0];
    console.log('🔍 Only one param found:', firstKey);
    searchQuery = req.query[firstKey];
  }

  // If still no query, return error with ALL info
  if (!searchQuery || searchQuery.trim() === '') {
    console.log('❌ NO QUERY FOUND! Returning error...');
    return res.status(400).json({
      success: false,
      error: 'Search query is required. Please send ?query=your_search_term',
      debug: {
        receivedQuery: searchQuery,
        allParams: req.query,
        paramCount: Object.keys(req.query).length,
        paramNames: Object.keys(req.query),
        rawUrl: req.url,
        help: 'Try: /api/youtube/search?query=flutter OR /api/youtube/search?q=flutter'
      }
    });
  }

  console.log('✅ Query found:', searchQuery);

  try {
    console.log('🔍 Calling YouTube API...');

    // SIMPLE YouTube API call
    const response = await axios.get(`${YOUTUBE_API_URL}/search`, {
      params: {
        part: 'snippet',
        q: searchQuery.trim(),
        maxResults: req.query.maxResults || 20,
        type: 'video',
        key: YOUTUBE_API_KEY
      },
      timeout: 10000 // 10 second timeout
    });

    console.log('✅ YouTube API success. Items:', response.data.items?.length || 0);

    // Format the response
    const videos = (response.data.items || []).map(item => ({
      id: item.id?.videoId || '',
      title: item.snippet?.title || 'No Title',
      description: item.snippet?.description || '',
      thumbnail: item.snippet?.thumbnails?.high?.url ||
        item.snippet?.thumbnails?.medium?.url ||
        item.snippet?.thumbnails?.default?.url ||
        'https://via.placeholder.com/480x360',
      channelTitle: item.snippet?.channelTitle || 'Unknown Channel',
      channelId: item.snippet?.channelId || '',
      publishedAt: item.snippet?.publishedAt || new Date().toISOString(),
      views: '0',
      likes: '0',
      duration: 'PT0M0S'
    }));

    res.json({
      success: true,
      videos: videos,
      nextPageToken: response.data.nextPageToken,
      prevPageToken: response.data.prevPageToken,
      totalResults: response.data.pageInfo?.totalResults || 0,
      queryUsed: searchQuery,
      message: `Found ${videos.length} videos for "${searchQuery}"`
    });

  } catch (error) {
    console.error('❌ YouTube API Error:', {
      message: error.message,
      code: error.code,
      status: error.response?.status,
      data: error.response?.data
    });

    // Return mock data for testing
    const mockVideos = [
      {
        id: 'dQw4w9WgXcQ',
        title: `Rick Astley - Never Gonna Give You Up (Search: ${searchQuery})`,
        description: 'Official Rickroll video for testing',
        thumbnail: 'https://img.youtube.com/vi/dQw4w9WgXcQ/maxresdefault.jpg',
        channelTitle: 'Rick Astley',
        channelId: 'UCuAXFkgsw1L7xaCfnd5JJOw',
        publishedAt: '2009-10-25T06:57:33Z',
        views: '1500000000',
        likes: '10000000',
        duration: 'PT3M33S'
      },
      {
        id: '9bZkp7q19f0',
        title: `PSY - GANGNAM STYLE (Search: ${searchQuery})`,
        description: 'Official music video for testing',
        thumbnail: 'https://img.youtube.com/vi/9bZkp7q19f0/maxresdefault.jpg',
        channelTitle: 'officialpsy',
        channelId: 'UCkQO3QsgTpNTsOw6ujimT5Q',
        publishedAt: '2012-07-15T07:46:32Z',
        views: '5000000000',
        likes: '25000000',
        duration: 'PT4M13S'
      }
    ];

    res.json({
      success: true,
      videos: mockVideos,
      queryUsed: searchQuery,
      message: 'Using mock data for testing (YouTube API failed)',
      error: error.message
    });
  }
});

// Alternative search endpoint (different URL)
app.get('/api/search', async (req, res) => {
  console.log('🔍 ALTERNATIVE SEARCH ENDPOINT CALLED');
  res.json({
    success: true,
    message: 'Alternative endpoint - call /api/youtube/search instead',
    yourParams: req.query
  });
});

// ======================
// GET TRENDING VIDEOS
// ======================

app.get('/api/youtube/trending', async (req, res) => {
  console.log('📺 Fetching trending videos...');

  try {
    const response = await axios.get(`${YOUTUBE_API_URL}/videos`, {
      params: {
        part: 'snippet,statistics',
        chart: 'mostPopular',
        regionCode: 'IN',
        maxResults: 20,
        key: YOUTUBE_API_KEY
      }
    });

    const videos = (response.data.items || []).map(item => ({
      id: item.id,
      title: item.snippet?.title || 'No Title',
      thumbnail: item.snippet?.thumbnails?.high?.url ||
        item.snippet?.thumbnails?.medium?.url ||
        item.snippet?.thumbnails?.default?.url,
      channelTitle: item.snippet?.channelTitle || 'Unknown',
      views: item.statistics?.viewCount || '0',
      likes: item.statistics?.likeCount || '0',
      publishedAt: item.snippet?.publishedAt
    }));

    res.json({
      success: true,
      videos: videos,
      message: `Found ${videos.length} trending videos`
    });

  } catch (error) {
    console.error('Trending error:', error.message);
    res.json({
      success: true,
      videos: [
        {
          id: 'test1',
          title: 'Trending Video 1 (Mock)',
          thumbnail: 'https://via.placeholder.com/480x360',
          channelTitle: 'Mock Channel',
          views: '1000000',
          likes: '50000'
        },
        {
          id: 'test2',
          title: 'Trending Video 2 (Mock)',
          thumbnail: 'https://via.placeholder.com/480x360',
          channelTitle: 'Mock Channel',
          views: '2000000',
          likes: '100000'
        }
      ],
      message: 'Using mock trending data'
    });
  }
});

// ======================
// YOUTUBE SHORTS ENDPOINTS
// ======================

// Get YouTube Shorts
// ======================
// YOUTUBE SHORTS ENDPOINT (SIMPLE VERSION)
// ======================
// ======================
// YOUTUBE SHORTS ENDPOINT (SIMPLE VERSION)

// Add this test endpoint
app.get('/api/youtube/test/shorts', async (req, res) => {
  console.log('🧪 TESTING SHORTS PLAYBACK');

  // Test with known working Shorts
  const testShorts = [
    {
      id: 'x60IFDf5Tw8',
      title: 'Test Short 1',
      thumbnail: 'https://img.youtube.com/vi/x60IFDf5Tw8/mqdefault.jpg',
      channelTitle: 'Test Channel',
      isShort: true,
      shortUrl: 'https://www.youtube.com/shorts/x60IFDf5Tw8'
    },
    {
      id: '9bZkp7q19f0', // Gangnam Style
      title: 'Test Short 2',
      thumbnail: 'https://img.youtube.com/vi/9bZkp7q19f0/mqdefault.jpg',
      channelTitle: 'PSY',
      isShort: true,
      shortUrl: 'https://www.youtube.com/shorts/9bZkp7q19f0'
    }
  ];

  res.json({
    success: true,
    videos: testShorts,
    message: 'Test Shorts data'
  });
});
// ======================
app.get('/api/youtube/shorts', async (req, res) => {
  console.log('🎬 SHORTS ENDPOINT CALLED');
  console.log('📊 Query params:', req.query);

  try {
    const { maxResults = 20, regionCode = 'IN', pageToken } = req.query;

    console.log('🔍 Calling YouTube API for REAL Shorts...');

    // Method 1: Search for popular Shorts with specific patterns
    const shortsSearchTerms = [
      '#shorts',                       // Most reliable
      'shorts',                        // Generic
      '#short',                        // Alternative
      '#shortsvideo',                  // #shorts hashtag
      'short video',                   // Generic term
    ];

    // Try multiple strategies to get real Shorts
    let allShorts = [];
    let attempts = 0;
    const maxAttempts = 2;

    while (allShorts.length < maxResults && attempts < maxAttempts) {
      const searchTerm = shortsSearchTerms[attempts % shortsSearchTerms.length];
      console.log(`🔄 Attempt ${attempts + 1}: Searching for "${searchTerm}"`);

      try {
        const searchResponse = await axios.get(`${YOUTUBE_API_URL}/search`, {
          params: {
            part: 'snippet',
            type: 'video',
            videoDuration: 'short', // CRITICAL: Filter for short duration
            maxResults: parseInt(maxResults) * 2, // Get more to filter
            regionCode: regionCode,
            pageToken: attempts === 0 ? (pageToken || undefined) : undefined,
            order: 'viewCount', // Most popular
            q: searchTerm,
            key: YOUTUBE_API_KEY,
            safeSearch: 'none'
          },
          timeout: 10000
        });

        console.log(`📊 Found ${searchResponse.data.items?.length || 0} potential Shorts`);

        if (searchResponse.data.items && searchResponse.data.items.length > 0) {
          // Extract video IDs
          const videoIds = searchResponse.data.items
            .map(item => item.id?.videoId)
            .filter(id => id && id.trim() !== '');

          if (videoIds.length > 0) {
            // Get video details in batch
            const videoDetailsResponse = await axios.get(`${YOUTUBE_API_URL}/videos`, {
              params: {
                part: 'contentDetails,statistics,snippet',
                id: videoIds.join(','),
                key: YOUTUBE_API_KEY
              },
              timeout: 10000
            });

            // Filter for REAL Shorts (≤ 60 seconds)
            const realShorts = (videoDetailsResponse.data.items || []).filter(video => {
              const duration = video.contentDetails?.duration || '';

              // Parse ISO 8601 duration (PT15S, PT30S, PT60S, etc.)
              if (!duration.startsWith('PT')) return false;

              const hoursMatch = duration.match(/(\d+)H/);
              const minutesMatch = duration.match(/(\d+)M/);
              const secondsMatch = duration.match(/(\d+)S/);

              const hours = hoursMatch ? parseInt(hoursMatch[1]) : 0;
              const minutes = minutesMatch ? parseInt(minutesMatch[1]) : 0;
              const seconds = secondsMatch ? parseInt(secondsMatch[1]) : 0;

              // Check if total seconds <= 60 (1 minute) - YouTube Shorts limit
              const totalSeconds = (hours * 3600) + (minutes * 60) + seconds;
              const isShort = totalSeconds > 0 && totalSeconds <= 60;

              // Also check title/description for Shorts indicators
              const title = (video.snippet?.title || '').toLowerCase();
              const description = (video.snippet?.description || '').toLowerCase();
              const hasShortsKeyword = title.includes('#shorts') ||
                title.includes('shorts') ||
                description.includes('#shorts') ||
                description.includes('shorts');

              return isShort || hasShortsKeyword;
            });

            console.log(`✅ Found ${realShorts.length} REAL Shorts from this search`);

            // Convert to our format
            const formattedShorts = realShorts.map(video => {
              const searchItem = searchResponse.data.items.find(
                item => item.id?.videoId === video.id
              );

              return {
                id: video.id,
                title: video.snippet?.title || 'YouTube Short',
                description: video.snippet?.description || '',
                thumbnail: video.snippet?.thumbnails?.maxres?.url ||
                  video.snippet?.thumbnails?.high?.url ||
                  video.snippet?.thumbnails?.medium?.url ||
                  video.snippet?.thumbnails?.default?.url ||
                  `https://img.youtube.com/vi/${video.id}/maxresdefault.jpg`,
                channelTitle: video.snippet?.channelTitle || 'Unknown Channel',
                channelId: video.snippet?.channelId || '',
                channelAvatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(video.snippet?.channelTitle || 'Channel')}&background=random`,
                publishedAt: video.snippet?.publishedAt || new Date().toISOString(),
                duration: video.contentDetails?.duration || 'PT15S',
                views: video.statistics?.viewCount || '0',
                likes: video.statistics?.likeCount || '0',
                comments: video.statistics?.commentCount || '0',
                isShort: true,
                shortUrl: `https://www.youtube.com/shorts/${video.id}`,
                // Additional metadata for better filtering
                durationInSeconds: _parseDurationToSeconds(video.contentDetails?.duration || 'PT0S'),
                hasShortsInTitle: (video.snippet?.title || '').toLowerCase().includes('#shorts'),
                hasShortsInDesc: (video.snippet?.description || '').toLowerCase().includes('#shorts')
              };
            });

            allShorts = [...allShorts, ...formattedShorts];

            // Remove duplicates
            allShorts = Array.from(new Map(allShorts.map(v => [v.id, v])).values());

            console.log(`📈 Total unique Shorts so far: ${allShorts.length}`);
          }
        }
      } catch (searchError) {
        console.error(`❌ Search attempt ${attempts + 1} failed:`, searchError.message);
      }

      attempts++;

      // Small delay between attempts to avoid rate limiting
      if (attempts < maxAttempts && allShorts.length < maxResults) {
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }

    // If we still don't have enough Shorts, try one more strategy
    if (allShorts.length < maxResults) {
      console.log('🔄 Trying alternative strategy: Simple Shorts search...');

      try {
        const response = await axios.get(`${YOUTUBE_API_URL}/search`, {
          params: {
            part: 'snippet',
            type: 'video',
            videoDuration: 'short',
            maxResults: parseInt(maxResults),
            regionCode: regionCode,
            q: '#shorts',
            key: YOUTUBE_API_KEY
          }
        });

        console.log('✅ YouTube API response received');

        // PROCESS VIDEOS PROPERLY
        const videos = response.data.items.map(item => {
          // Get video ID correctly
          const videoId = item.id?.videoId || item.id || '';

          console.log(`🎯 Processing video: ${videoId}`);

          // Check if it's a valid YouTube ID (11 characters)
          const isValidId = /^[a-zA-Z0-9_-]{11}$/.test(videoId);

          if (!isValidId) {
            console.log(`⚠️ Skipping invalid video ID: ${videoId}`);
            return null;
          }

          return {
            id: videoId, // CRITICAL: Ensure this is the actual video ID
            title: item.snippet?.title || 'YouTube Short',
            description: item.snippet?.description || '',
            thumbnail: item.snippet?.thumbnails?.high?.url ||
              item.snippet?.thumbnails?.medium?.url ||
              `https://img.youtube.com/vi/${videoId}/mqdefault.jpg`,
            channelTitle: item.snippet?.channelTitle || 'Unknown Channel',
            channelId: item.snippet?.channelId || '',
            publishedAt: item.snippet?.publishedAt || new Date().toISOString(),
            duration: 'PT60S', // Default for Shorts
            views: '0',
            likes: '0',
            comments: '0',
            isShort: true,
            shortUrl: `https://www.youtube.com/shorts/${videoId}`, // Correct Shorts URL
            youtubeUrl: `https://www.youtube.com/watch?v=${videoId}` // Regular URL as fallback
          };
        }).filter(video => video !== null); // Remove null entries

        console.log(`✅ Processed ${videos.length} valid Shorts`);

        // Add to existing shorts
        allShorts = [...allShorts, ...videos];
        allShorts = Array.from(new Map(allShorts.map(v => [v.id, v])).values());
        allShorts = allShorts.slice(0, maxResults);

        res.json({
          success: true,
          videos: allShorts,
          nextPageToken: response.data.nextPageToken,
          message: `Found ${allShorts.length} Shorts`
        });

      } catch (error) {
        console.error('❌ Alternative strategy error:', error.message);
        throw error; // Re-throw to be caught by outer try-catch
      }
    } else {
      // Return the shorts we found
      allShorts = allShorts.slice(0, maxResults);

      res.json({
        success: true,
        videos: allShorts,
        nextPageToken: null,
        message: `Found ${allShorts.length} Shorts`
      });
    }

  } catch (error) {
    console.error('❌ YouTube Shorts API Error:', error.message);

    // Even on error, try to return some real data if possible
    // or return empty array instead of mock data
    res.json({
      success: true,
      videos: [], // Empty array instead of mock data
      message: 'Could not fetch real Shorts. Please try again.',
      error: error.message
    });
  }
});

// Helper function to parse ISO 8601 duration to seconds
function _parseDurationToSeconds(duration) {
  try {
    if (!duration || !duration.startsWith('PT')) return 0;

    const hoursMatch = duration.match(/(\d+)H/);
    const minutesMatch = duration.match(/(\d+)M/);
    const secondsMatch = duration.match(/(\d+)S/);

    const hours = hoursMatch ? parseInt(hoursMatch[1]) : 0;
    const minutes = minutesMatch ? parseInt(minutesMatch[1]) : 0;
    const seconds = secondsMatch ? parseInt(secondsMatch[1]) : 0;

    return (hours * 3600) + (minutes * 60) + seconds;
  } catch (e) {
    console.error('Error parsing duration:', e);
    return 0;
  }
}

// Search YouTube Shorts
app.get('/api/youtube/search/shorts', async (req, res) => {
  console.log('🔍 Searching for REAL YouTube Shorts...');
  console.log('📊 Query params:', req.query);

  const searchQuery = req.query.query || req.query.q || req.query.search;

  if (!searchQuery || searchQuery.trim() === '') {
    return res.status(400).json({
      success: false,
      error: 'Search query is required for Shorts search'
    });
  }

  console.log('🔍 Searching REAL Shorts for:', searchQuery);

  try {
    const { maxResults = 20, regionCode = 'IN', pageToken } = req.query;

    // Search for the query + "shorts" to get better results
    const enhancedQuery = `${searchQuery} #shorts`;

    const response = await axios.get(`${YOUTUBE_API_URL}/search`, {
      params: {
        part: 'snippet',
        type: 'video',
        videoDuration: 'short', // Critical filter
        maxResults: parseInt(maxResults) * 2, // Get more to filter
        regionCode: regionCode,
        pageToken: pageToken || undefined,
        q: enhancedQuery,
        key: YOUTUBE_API_KEY
      }
    });

    console.log('✅ Search found:', response.data.items?.length || 0, 'videos');

    if (!response.data.items || response.data.items.length === 0) {
      return res.json({
        success: true,
        videos: [],
        message: `No Shorts found for "${searchQuery}"`
      });
    }

    // Get video IDs
    const videoIds = response.data.items
      .map(item => item.id?.videoId)
      .filter(id => id && id.trim() !== '');

    if (videoIds.length === 0) {
      return res.json({
        success: true,
        videos: [],
        message: `No valid Shorts found for "${searchQuery}"`
      });
    }

    // Get video details
    const videoResponse = await axios.get(`${YOUTUBE_API_URL}/videos`, {
      params: {
        part: 'contentDetails,statistics,snippet',
        id: videoIds.join(','),
        key: YOUTUBE_API_KEY
      }
    });

    // Filter for REAL Shorts (≤ 60 seconds)
    const realShorts = (videoResponse.data.items || []).filter(video => {
      const duration = video.contentDetails?.duration || '';
      const seconds = _parseDurationToSeconds(duration);
      return seconds > 0 && seconds <= 60;
    });

    console.log(`✅ Filtered to ${realShorts.length} REAL Shorts`);

    // Format the response
    const videos = realShorts.map(video => {
      const searchItem = response.data.items.find(item => item.id?.videoId === video.id);

      return {
        id: video.id,
        title: video.snippet?.title || 'YouTube Short',
        description: video.snippet?.description || '',
        thumbnail: video.snippet?.thumbnails?.maxres?.url ||
          video.snippet?.thumbnails?.high?.url ||
          video.snippet?.thumbnails?.medium?.url ||
          video.snippet?.thumbnails?.default?.url ||
          `https://img.youtube.com/vi/${video.id}/maxresdefault.jpg`,
        channelTitle: video.snippet?.channelTitle || 'Unknown Channel',
        channelId: video.snippet?.channelId || '',
        channelAvatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(video.snippet?.channelTitle || 'Channel')}&background=random`,
        publishedAt: video.snippet?.publishedAt || new Date().toISOString(),
        duration: video.contentDetails?.duration || 'PT15S',
        views: video.statistics?.viewCount || '0',
        likes: video.statistics?.likeCount || '0',
        comments: video.statistics?.commentCount || '0',
        isShort: true,
        shortUrl: `https://www.youtube.com/shorts/${video.id}`,
        durationInSeconds: _parseDurationToSeconds(video.contentDetails?.duration || 'PT0S')
      };
    });

    res.json({
      success: true,
      videos: videos.slice(0, maxResults),
      nextPageToken: response.data.nextPageToken,
      totalResults: videos.length,
      queryUsed: searchQuery,
      message: `Found ${videos.length} real Shorts for "${searchQuery}"`
    });

  } catch (error) {
    console.error('❌ Shorts search error:', error.message);

    // Return empty array instead of mock data
    res.json({
      success: true,
      videos: [],
      queryUsed: searchQuery,
      message: `No real Shorts found for "${searchQuery}". Try a different search term.`,
      error: error.message
    });
  }
});

// Get popular Shorts by category
app.get('/api/youtube/popular/shorts', async (req, res) => {
  console.log('🔥 Fetching popular Shorts...');
  console.log('📊 Query params:', req.query);

  try {
    const { category = 'all', maxResults = 20, regionCode = 'IN' } = req.query;

    let videoCategoryId;

    // If category is specified, get its ID
    if (category !== 'all') {
      const categoriesResponse = await axios.get(`${YOUTUBE_API_URL}/videoCategories`, {
        params: {
          part: 'snippet',
          regionCode: regionCode,
          key: YOUTUBE_API_KEY
        }
      });

      const categoryObj = categoriesResponse.data.items.find(
        cat => cat.snippet.title.toLowerCase() === category.toLowerCase()
      );

      videoCategoryId = categoryObj?.id;
      console.log(`📌 Category "${category}" ID:`, videoCategoryId);
    }

    // Get popular videos (including Shorts)
    const response = await axios.get(`${YOUTUBE_API_URL}/videos`, {
      params: {
        part: 'snippet,contentDetails,statistics',
        chart: 'mostPopular',
        regionCode: regionCode,
        maxResults: parseInt(maxResults),
        videoCategoryId: videoCategoryId,
        key: YOUTUBE_API_KEY
      }
    });

    console.log('✅ Popular videos found:', response.data.items?.length || 0);

    // Filter for short videos (duration <= 60 seconds)
    const shortVideos = [];

    for (const item of response.data.items) {
      const duration = item.contentDetails?.duration || 'PT0S';

      // Parse duration to check if it's short
      const isShort = isVideoShort(duration);

      if (isShort) {
        const channelResponse = await axios.get(`${YOUTUBE_API_URL}/channels`, {
          params: {
            part: 'snippet',
            id: item.snippet.channelId,
            key: YOUTUBE_API_KEY
          }
        });

        shortVideos.push({
          id: item.id,
          title: item.snippet.title,
          description: item.snippet.description,
          thumbnail: item.snippet.thumbnails?.high?.url ||
            item.snippet.thumbnails?.medium?.url ||
            item.snippet.thumbnails?.default?.url,
          channelTitle: item.snippet.channelTitle,
          channelId: item.snippet.channelId,
          channelAvatar: channelResponse.data.items[0]?.snippet?.thumbnails?.default?.url,
          publishedAt: item.snippet.publishedAt,
          duration: duration,
          views: item.statistics?.viewCount || '0',
          likes: item.statistics?.likeCount || '0',
          comments: item.statistics?.commentCount || '0',
          isShort: true,
          category: category,
          shortUrl: `https://www.youtube.com/shorts/${item.id}`
        });
      }
    }

    console.log(`✅ Filtered ${shortVideos.length} Shorts from popular videos`);

    res.json({
      success: true,
      videos: shortVideos,
      category: category,
      totalPopular: response.data.items?.length || 0,
      totalShorts: shortVideos.length,
      message: `Found ${shortVideos.length} popular Shorts in category "${category}"`
    });

  } catch (error) {
    console.error('❌ Popular Shorts error:', error.message);

    // Mock popular Shorts data
    const mockPopularShorts = [
      {
        id: 'pop1',
        title: '🔥 TRENDING SHORT!',
        description: 'This Short is trending right now!',
        thumbnail: 'https://picsum.photos/480/720?random=3',
        channelTitle: 'Trending Channel',
        channelId: 'UC789',
        channelAvatar: 'https://randomuser.me/api/portraits/men/4.jpg',
        publishedAt: new Date().toISOString(),
        duration: 'PT25S',
        views: '5000000',
        likes: '250000',
        comments: '10000',
        isShort: true,
        category: req.query.category || 'all',
        shortUrl: 'https://www.youtube.com/shorts/pop1'
      },
      {
        id: 'pop2',
        title: 'VIRAL SHORT VIDEO!',
        description: 'Watch this viral short video',
        thumbnail: 'https://picsum.photos/480/720?random=4',
        channelTitle: 'Viral Videos',
        channelId: 'UC101',
        channelAvatar: 'https://randomuser.me/api/portraits/women/5.jpg',
        publishedAt: new Date().toISOString(),
        duration: 'PT45S',
        views: '3000000',
        likes: '150000',
        comments: '7500',
        isShort: true,
        category: req.query.category || 'all',
        shortUrl: 'https://www.youtube.com/shorts/pop2'
      }
    ];

    res.json({
      success: true,
      videos: mockPopularShorts,
      category: req.query.category || 'all',
      message: 'Using mock popular Shorts data',
      error: error.message
    });
  }
});

// Get Shorts by channel
app.get('/api/youtube/channel/:channelId/shorts', async (req, res) => {
  console.log('👤 Fetching Shorts for channel:', req.params.channelId);

  try {
    const { channelId } = req.params;
    const { maxResults = 20, pageToken } = req.query;

    // First get channel info
    const channelResponse = await axios.get(`${YOUTUBE_API_URL}/channels`, {
      params: {
        part: 'snippet,statistics',
        id: channelId,
        key: YOUTUBE_API_KEY
      }
    });

    if (!channelResponse.data.items || channelResponse.data.items.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Channel not found'
      });
    }

    // Search for channel's short videos
    const searchResponse = await axios.get(`${YOUTUBE_API_URL}/search`, {
      params: {
        part: 'snippet',
        channelId: channelId,
        type: 'video',
        videoDuration: 'short', // Only short videos
        maxResults: parseInt(maxResults),
        pageToken: pageToken || undefined,
        order: 'date', // Latest first
        key: YOUTUBE_API_KEY
      }
    });

    const videos = await Promise.all(
      searchResponse.data.items.map(async (item) => {
        try {
          const videoResponse = await axios.get(`${YOUTUBE_API_URL}/videos`, {
            params: {
              part: 'contentDetails,statistics',
              id: item.id.videoId,
              key: YOUTUBE_API_KEY
            }
          });

          const videoDetail = videoResponse.data.items[0];

          return {
            id: item.id.videoId,
            title: item.snippet.title,
            description: item.snippet.description,
            thumbnail: item.snippet.thumbnails?.high?.url ||
              item.snippet.thumbnails?.medium?.url ||
              item.snippet.thumbnails?.default?.url,
            channelTitle: item.snippet.channelTitle,
            channelId: item.snippet.channelId,
            publishedAt: item.snippet.publishedAt,
            duration: videoDetail?.contentDetails?.duration || 'PT15S',
            views: videoDetail?.statistics?.viewCount || '0',
            likes: videoDetail?.statistics?.likeCount || '0',
            comments: videoDetail?.statistics?.commentCount || '0',
            isShort: true,
            shortUrl: `https://www.youtube.com/shorts/${item.id.videoId}`
          };
        } catch (error) {
          console.error(`Error getting video ${item.id.videoId}:`, error.message);
          return null;
        }
      })
    );

    const validVideos = videos.filter(v => v !== null);

    res.json({
      success: true,
      videos: validVideos,
      channelInfo: {
        title: channelResponse.data.items[0].snippet.title,
        description: channelResponse.data.items[0].snippet.description,
        thumbnail: channelResponse.data.items[0].snippet.thumbnails?.high?.url,
        subscribers: channelResponse.data.items[0].statistics?.subscriberCount,
        videoCount: channelResponse.data.items[0].statistics?.videoCount,
        viewCount: channelResponse.data.items[0].statistics?.viewCount
      },
      nextPageToken: searchResponse.data.nextPageToken,
      message: `Found ${validVideos.length} Shorts for channel`
    });

  } catch (error) {
    console.error('❌ Channel Shorts error:', error.message);

    res.json({
      success: true,
      videos: [],
      channelInfo: {},
      message: 'No Shorts found for this channel',
      error: error.message
    });
  }
});

// Get Shorts recommendations
app.post('/api/youtube/recommendations/shorts', async (req, res) => {
  console.log('🎯 Getting Shorts recommendations...');
  console.log('📊 Request body:', req.body);

  try {
    const { watchedVideos = [], maxResults = 20, regionCode = 'IN' } = req.body;

    // Get related videos for watched videos
    const allRelatedVideos = [];

    for (const videoId of watchedVideos.slice(0, 3)) {
      try {
        const response = await axios.get(`${YOUTUBE_API_URL}/search`, {
          params: {
            part: 'snippet',
            relatedToVideoId: videoId,
            type: 'video',
            videoDuration: 'short', // Only shorts
            maxResults: 10,
            regionCode: regionCode,
            key: YOUTUBE_API_KEY
          }
        });

        const videos = response.data.items.map(item => ({
          id: item.id.videoId,
          title: item.snippet.title,
          description: item.snippet.description,
          thumbnail: item.snippet.thumbnails?.high?.url ||
            item.snippet.thumbnails?.medium?.url ||
            item.snippet.thumbnails?.default?.url,
          channelTitle: item.snippet.channelTitle,
          channelId: item.snippet.channelId,
          publishedAt: item.snippet.publishedAt,
          isShort: true,
          shortUrl: `https://www.youtube.com/shorts/${item.id.videoId}`
        }));

        allRelatedVideos.push(...videos);
      } catch (error) {
        console.error(`Error getting related for ${videoId}:`, error.message);
      }
    }

    // Remove duplicates
    const uniqueVideos = Array.from(
      new Map(allRelatedVideos.map(v => [v.id, v])).values()
    ).slice(0, maxResults);

    res.json({
      success: true,
      videos: uniqueVideos,
      message: `Found ${uniqueVideos.length} recommended Shorts`
    });

  } catch (error) {
    console.error('❌ Shorts recommendations error:', error.message);

    // Mock recommendations
    const mockRecommendations = [
      {
        id: 'rec1',
        title: 'Recommended Short 1',
        description: 'You might like this Short',
        thumbnail: 'https://picsum.photos/480/720?random=5',
        channelTitle: 'Recommendation Engine',
        channelId: 'UC202',
        publishedAt: new Date().toISOString(),
        isShort: true,
        shortUrl: 'https://www.youtube.com/shorts/rec1'
      },
      {
        id: 'rec2',
        title: 'Recommended Short 2',
        description: 'Based on your watch history',
        thumbnail: 'https://picsum.photos/480/720?random=6',
        channelTitle: 'AI Recommendations',
        channelId: 'UC303',
        publishedAt: new Date().toISOString(),
        isShort: true,
        shortUrl: 'https://www.youtube.com/shorts/rec2'
      }
    ];

    res.json({
      success: true,
      videos: mockRecommendations,
      message: 'Using mock recommendations',
      error: error.message
    });
  }
});

// Get Shorts by category
app.get('/api/youtube/category/shorts', async (req, res) => {
  console.log('🏷️ Fetching Shorts by category:', req.query.category);

  try {
    const { category, maxResults = 20, regionCode = 'IN' } = req.query;

    if (!category) {
      return res.status(400).json({
        success: false,
        error: 'Category parameter is required'
      });
    }

    // Get category ID
    const categoriesResponse = await axios.get(`${YOUTUBE_API_URL}/videoCategories`, {
      params: {
        part: 'snippet',
        regionCode: regionCode,
        key: YOUTUBE_API_KEY
      }
    });

    const categoryObj = categoriesResponse.data.items.find(
      cat => cat.snippet.title.toLowerCase().includes(category.toLowerCase()) ||
        cat.snippet.title.toLowerCase() === category.toLowerCase()
    );

    if (!categoryObj) {
      return res.json({
        success: true,
        videos: [],
        category: category,
        message: `No videos found for category "${category}"`
      });
    }

    // Search for videos in this category
    const response = await axios.get(`${YOUTUBE_API_URL}/search`, {
      params: {
        part: 'snippet',
        type: 'video',
        videoCategoryId: categoryObj.id,
        videoDuration: 'short',
        maxResults: parseInt(maxResults),
        regionCode: regionCode,
        order: 'viewCount',
        key: YOUTUBE_API_KEY
      }
    });

    const videos = response.data.items.map(item => ({
      id: item.id.videoId,
      title: item.snippet.title,
      description: item.snippet.description,
      thumbnail: item.snippet.thumbnails?.high?.url ||
        item.snippet.thumbnails?.medium?.url ||
        item.snippet.thumbnails?.default?.url,
      channelTitle: item.snippet.channelTitle,
      channelId: item.snippet.channelId,
      publishedAt: item.snippet.publishedAt,
      isShort: true,
      category: category,
      shortUrl: `https://www.youtube.com/shorts/${item.id.videoId}`
    }));

    res.json({
      success: true,
      videos: videos,
      category: category,
      categoryId: categoryObj.id,
      message: `Found ${videos.length} Shorts in category "${category}"`
    });

  } catch (error) {
    console.error('❌ Category Shorts error:', error.message);

    res.json({
      success: true,
      videos: [],
      category: req.query.category,
      message: `No Shorts found for category "${req.query.category}"`,
      error: error.message
    });
  }
});

// Helper function to check if video is short
function isVideoShort(duration) {
  try {
    if (!duration || !duration.startsWith('PT')) return false;

    const hoursMatch = duration.match(/(\d+)H/);
    const minutesMatch = duration.match(/(\d+)M/);
    const secondsMatch = duration.match(/(\d+)S/);

    const hours = hoursMatch ? parseInt(hoursMatch[1]) : 0;
    const minutes = minutesMatch ? parseInt(minutesMatch[1]) : 0;
    const seconds = secondsMatch ? parseInt(secondsMatch[1]) : 0;

    // Check if total seconds <= 60 (1 minute)
    const totalSeconds = (hours * 3600) + (minutes * 60) + seconds;
    return totalSeconds <= 60;
  } catch (error) {
    console.error('Error parsing duration:', error);
    return false;
  }
}

// ======================
// BASIC ROUTES
// ======================

app.get('/', (req, res) => {
  res.json({
    service: 'YouTube Clone API',
    version: '1.0.0',
    status: 'running',
    endpoints: {
      test: 'GET /api/test-params?query=hello',
      search: 'GET /api/youtube/search?query=your_search',
      shorts: 'GET /api/youtube/shorts',
      trending: 'GET /api/youtube/trending',
      echo: 'GET /api/echo?any=params'
    },
    note: 'For search, use ?query=term OR ?q=term'
  });
});

app.get('/api/health', (req, res) => {
  res.json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage()
  });
});

app.get('/api/test', (req, res) => {
  res.json({
    success: true,
    message: 'API is working!',
    timestamp: new Date().toISOString()
  });
});

// ======================
// AUTH ROUTES
// ======================

const jwt = require('jsonwebtoken');

app.post('/api/auth/register', (req, res) => {
  console.log('Register:', req.body);
  res.json({
    success: true,
    message: 'Registration successful (demo)',
    token: 'demo-jwt-token'
  });
});

app.post('/api/auth/login', (req, res) => {
  console.log('Login:', req.body);
  res.json({
    success: true,
    message: 'Login successful (demo)',
    token: 'demo-jwt-token',
    user: {
      id: 1,
      email: req.body.email,
      username: 'Demo User'
    }
  });
});

// ======================
// ERROR HANDLING
// ======================

// 404 handler
app.use('*', (req, res) => {
  console.log('404 - Route not found:', req.originalUrl);
  res.status(404).json({
    success: false,
    error: `Route not found: ${req.originalUrl}`,
    availableRoutes: [
      'GET /',
      'GET /api/health',
      'GET /api/test',
      'GET /api/test-params?query=test',
      'GET /api/echo?any=param',
      'GET /api/youtube/search?query=search_term',
      'GET /api/youtube/trending',
      'POST /api/auth/register',
      'POST /api/auth/login'
    ]
  });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({
    success: false,
    error: err.message || 'Internal server error'
  });
});

// ======================
// START SERVER
// ======================

const PORT = process.env.PORT || 3000;

app.listen(PORT, '0.0.0.0', () => {
  console.log(`
  ╔═══════════════════════════════════════════╗
  ║   🚀 YOUTUBE CLONE BACKEND STARTED       ║
  ╚═══════════════════════════════════════════╝

  📍 Local:    http://localhost:${PORT}
  📍 Network:  http://192.168.1.194:${PORT}
  📍 Android:  http://10.0.2.2:${PORT}

  🔗 Test Routes:
     • http://localhost:${PORT}/api/test-params?query=hello
     • http://localhost:${PORT}/api/echo?test=123
     • http://localhost:${PORT}/api/youtube/search?query=flutter
     • http://localhost:${PORT}/api/youtube/trending

  ✅ Server listening on port ${PORT}
  `);
});