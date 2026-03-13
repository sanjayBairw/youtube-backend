const { Video } = require('../models');
const fs = require('fs');
const path = require('path');

exports.initiateUpload = async (req, res) => {
  try {
    const { filename, fileSize, title, description, category } = req.body;
    
    // Create video record
    const video = await Video.create({
      title: title || filename,
      description: description || '',
      userId: req.user.id,
      category: category || 'Entertainment',
      videoUrl: '', // Will be updated after upload
      thumbnailUrl: '', // Will be updated
      duration: 0, // Will be updated
      uploadStatus: 'processing'
    });
    
    res.json({
      success: true,
      videoId: video.id,
      uploadId: video.id
    });
  } catch (error) {
    console.error('Initiate upload error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to initiate upload'
    });
  }
};

exports.uploadChunk = async (req, res) => {
  try {
    const { videoId, uploadId, chunkNumber } = req.body;
    const chunk = req.file;
    
    if (!chunk) {
      return res.status(400).json({
        success: false,
        error: 'No chunk provided'
      });
    }
    
    // Verify video exists and user owns it
    const video = await Video.findByPk(videoId);
    if (!video) {
      return res.status(404).json({
        success: false,
        error: 'Video not found'
      });
    }
    
    if (video.userId !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: 'Not authorized to upload to this video'
      });
    }
    
    // In production, you would:
    // 1. Save chunk to S3/MinIO/Cloudinary
    // 2. Track uploaded chunks in database
    // 3. Combine when complete
    
    // For development, we'll just simulate
    const chunkDir = path.join('uploads', 'chunks', videoId);
    if (!fs.existsSync(chunkDir)) {
      fs.mkdirSync(chunkDir, { recursive: true });
    }
    
    const chunkPath = path.join(chunkDir, `chunk-${chunkNumber}`);
    fs.renameSync(chunk.path, chunkPath);
    
    res.json({
      success: true,
      chunkNumber,
      etag: `etag-${Date.now()}-${chunkNumber}`,
      message: 'Chunk uploaded successfully'
    });
  } catch (error) {
    console.error('Upload chunk error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to upload chunk'
    });
  }
};

exports.completeUpload = async (req, res) => {
  try {
    const { videoId, uploadId, parts } = req.body;
    
    const video = await Video.findByPk(videoId);
    
    if (!video) {
      return res.status(404).json({
        success: false,
        error: 'Video not found'
      });
    }
    
    if (video.userId !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: 'Not authorized'
      });
    }
    
    // In production, you would:
    // 1. Combine all chunks from S3/MinIO
    // 2. Process video (transcode, generate thumbnail)
    // 3. Update video URLs
    
    // For development, simulate completion
    video.videoUrl = `/uploads/videos/${videoId}.mp4`;
    video.thumbnailUrl = `/uploads/thumbnails/${videoId}.jpg`;
    video.duration = 3600; // 1 hour in seconds
    video.uploadStatus = 'completed';
    
    await video.save();
    
    // Update user's video count
    await req.user.increment('videosCount');
    
    res.json({
      success: true,
      video: {
        id: video.id,
        title: video.title,
        videoUrl: video.videoUrl,
        thumbnailUrl: video.thumbnailUrl,
        duration: video.duration
      }
    });
  } catch (error) {
    console.error('Complete upload error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to complete upload'
    });
  }
};

exports.uploadThumbnail = async (req, res) => {
  try {
    const video = await Video.findByPk(req.params.id);
    
    if (!video) {
      return res.status(404).json({
        success: false,
        error: 'Video not found'
      });
    }
    
    if (video.userId !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: 'Not authorized to update this video'
      });
    }
    
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'No thumbnail provided'
      });
    }
    
    // Move thumbnail to permanent location
    const thumbnailsDir = 'uploads/thumbnails';
    if (!fs.existsSync(thumbnailsDir)) {
      fs.mkdirSync(thumbnailsDir, { recursive: true });
    }
    
    const thumbnailPath = path.join(thumbnailsDir, `${video.id}${path.extname(req.file.originalname)}`);
    fs.renameSync(req.file.path, thumbnailPath);
    
    video.thumbnailUrl = `/uploads/thumbnails/${path.basename(thumbnailPath)}`;
    await video.save();
    
    res.json({
      success: true,
      thumbnailUrl: video.thumbnailUrl
    });
  } catch (error) {
    console.error('Upload thumbnail error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to upload thumbnail'
    });
  }
};