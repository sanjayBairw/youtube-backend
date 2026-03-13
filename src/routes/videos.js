const express = require('express');
const router = express.Router();
const {
  getVideos,
  getVideo,
  searchVideos,
  likeVideo,
  getUserVideos,
  deleteVideo,
  // Add this simple function
  streamVideo
} = require('../controllers/videoController');
const { protect, optionalAuth } = require('../middleware/auth');

// Existing routes
router.get('/', optionalAuth, getVideos);
router.get('/search', searchVideos);
router.get('/user', protect, getUserVideos);
router.get('/:id', optionalAuth, getVideo);
router.post('/:id/like', protect, likeVideo);
router.delete('/:id', protect, deleteVideo);

// ADD THIS SIMPLE ROUTE for video streaming
router.get('/:id/play', streamVideo);

module.exports = router;