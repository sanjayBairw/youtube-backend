const express = require('express');
const router = express.Router();
const {
  initiateUpload,
  uploadChunk,
  completeUpload,
  uploadThumbnail
} = require('../controllers/uploadController');
const { protect } = require('../middleware/auth');
const { uploadChunk: uploadChunkMiddleware, uploadThumbnail: uploadThumbnailMiddleware } = require('../middleware/upload');

router.post('/initiate', protect, initiateUpload);
router.post('/chunk', protect, uploadChunkMiddleware, uploadChunk);
router.post('/complete', protect, completeUpload);
router.post('/:id/thumbnail', protect, uploadThumbnailMiddleware, uploadThumbnail);

module.exports = router;