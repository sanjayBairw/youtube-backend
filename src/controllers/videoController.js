const { Video, User, Comment, Subscription } = require('../models');
const { Op } = require('sequelize');
const VideoStreamingService = require('../services/VideoStreamingService');
const path = require('path');
const fs = require('fs').promises;

// ==================== STREAMING ENDPOINTS ====================

/**
 * Stream video with adaptive quality support
 */
exports.streamVideo = async (req, res) => {
  try {
    const { id } = req.params;
    const { quality } = req.query;

    await VideoStreamingService.streamVideo(id, quality, req, res);

    // Optional: Track view after streaming starts
    if (req.headers.range) {
      setTimeout(async () => {
        try {
          const video = await Video.findByPk(id);
          if (video) {
            video.views += 1;
            await video.save();
          }
        } catch (err) {
          // Silently fail view tracking
        }
      }, 5000); // Count as view after 5 seconds of streaming
    }
  } catch (error) {
    console.error('Stream video error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to stream video'
    });
  }
};

/**
 * Serve HLS manifest and segments
 */
exports.getHLSManifest = async (req, res) => {
  try {
    const { id } = req.params;

    await VideoStreamingService.serveHLSManifest(id, req, res);
  } catch (error) {
    console.error('HLS manifest error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get HLS manifest'
    });
  }
};

/**
 * Track video playback progress
 */
exports.trackPlayback = async (req, res) => {
  try {
    const { id } = req.params;
    const { timeWatched } = req.body;
    const userId = req.user.id;

    if (!timeWatched || timeWatched < 0) {
      return res.status(400).json({
        success: false,
        error: 'Invalid time watched'
      });
    }

    const result = await VideoStreamingService.trackPlayback(id, userId, timeWatched);

    res.json({
      success: true,
      ...result
    });
  } catch (error) {
    console.error('Track playback error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to track playback'
    });
  }
};

/**
 * Get available video qualities
 */
exports.getVideoQualities = async (req, res) => {
  try {
    const { id } = req.params;

    const qualities = await VideoStreamingService.getAvailableQualities(id);

    res.json({
      success: true,
      qualities
    });
  } catch (error) {
    console.error('Get qualities error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get video qualities'
    });
  }
};

/**
 * Get video statistics
 */
exports.getVideoStats = async (req, res) => {
  try {
    const { id } = req.params;

    const video = await Video.findByPk(id, {
      attributes: [
        'id',
        'views',
        'averageWatchTime',
        'completionRate',
        'likes',
        'dislikes',
        'duration',
        'commentCount',
        'createdAt'
      ]
    });

    if (!video) {
      return res.status(404).json({
        success: false,
        error: 'Video not found'
      });
    }

    // Calculate engagement rate
    const engagement = video.views > 0
      ? ((video.likes + video.commentCount) / video.views) * 100
      : 0;

    res.json({
      success: true,
      stats: {
        views: video.views,
        averageWatchTime: video.averageWatchTime,
        completionRate: video.completionRate,
        likes: video.likes,
        dislikes: video.dislikes,
        comments: video.commentCount,
        engagement: engagement.toFixed(2),
        duration: video.duration,
        published: video.createdAt,
        likeDislikeRatio: video.likes > 0
          ? ((video.likes - video.dislikes) / video.likes) * 100
          : 0
      }
    });
  } catch (error) {
    console.error('Get video stats error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get video statistics'
    });
  }
};

/**
 * Generate video thumbnail from specific timestamp
 */
exports.generateThumbnail = async (req, res) => {
  try {
    const { id } = req.params;
    const { timestamp = '00:00:01' } = req.query;

    const video = await Video.findByPk(id);
    if (!video) {
      return res.status(404).json({
        success: false,
        error: 'Video not found'
      });
    }

    // You'll need ffmpeg installed for this
    const { spawn } = require('child_process');
    const thumbnailPath = path.join(
      'uploads',
      'thumbnails',
      `${id}_${timestamp.replace(/:/g, '-')}.jpg`
    );

    const ffmpeg = spawn('ffmpeg', [
      '-i', video.videoKey,
      '-ss', timestamp,
      '-vframes', '1',
      '-q:v', '2',
      thumbnailPath,
      '-y'
    ]);

    ffmpeg.on('close', async (code) => {
      if (code === 0) {
        // Update video thumbnails array
        const thumbnails = Array.isArray(video.thumbnails)
          ? [...video.thumbnails, thumbnailPath]
          : [thumbnailPath];

        await video.update({ thumbnails });

        res.json({
          success: true,
          thumbnail: thumbnailPath,
          message: 'Thumbnail generated successfully'
        });
      } else {
        res.status(500).json({
          success: false,
          error: 'Failed to generate thumbnail'
        });
      }
    });

  } catch (error) {
    console.error('Generate thumbnail error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to generate thumbnail'
    });
  }
};

/**
 * Get video player configuration
 */
exports.getPlayerConfig = async (req, res) => {
  try {
    const { id } = req.params;

    const video = await Video.findByPk(id, {
      attributes: ['id', 'duration', 'qualities', 'hlsMasterKey', 'hasAdaptiveStreams']
    });

    if (!video) {
      return res.status(404).json({
        success: false,
        error: 'Video not found'
      });
    }

    const config = {
      videoId: video.id,
      duration: video.duration,
      sources: [],
      streaming: {
        hasAdaptiveStreams: video.hasAdaptiveStreams,
        supportsHLS: !!video.hlsMasterKey
      }
    };

    // Add progressive download source
    config.sources.push({
      src: `/api/videos/${id}/stream`,
      type: 'video/mp4',
      quality: 'auto'
    });

    // Add HLS source if available
    if (video.hlsMasterKey) {
      config.sources.push({
        src: `/api/videos/${id}/hls/master.m3u8`,
        type: 'application/x-mpegURL',
        quality: 'auto'
      });
    }

    // Add quality-specific sources
    if (video.qualities && video.qualities.length > 0) {
      video.qualities.forEach(quality => {
        config.sources.push({
          src: `/api/videos/${id}/stream?quality=${quality.quality}`,
          type: 'video/mp4',
          quality: quality.quality,
          bitrate: quality.bitrate
        });
      });
    }

    res.json({
      success: true,
      config
    });
  } catch (error) {
    console.error('Get player config error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get player configuration'
    });
  }
};

// ==================== UPDATE EXISTING ENDPOINTS ====================

/**
 * Enhanced getVideo endpoint with streaming info
 */
exports.getVideo = async (req, res) => {
  try {
    const video = await Video.findByPk(req.params.id, {
      include: [{
        model: User,
        as: 'user',
        attributes: ['id', 'username', 'channelName', 'avatar', 'subscribersCount']
      }]
    });

    if (!video) {
      return res.status(404).json({
        success: false,
        error: 'Video not found'
      });
    }

    // Check if user is subscribed to channel
    let isSubscribed = false;
    if (req.user) {
      const subscription = await Subscription.findOne({
        where: {
          subscriberId: req.user.id,
          channelId: video.user.id
        }
      });
      isSubscribed = !!subscription;
    }

    // Get streaming information
    const qualities = await VideoStreamingService.getAvailableQualities(req.params.id);
    const hasStreaming = video.hlsMasterKey || (video.qualities && video.qualities.length > 0);

    res.json({
      success: true,
      video: {
        ...video.toJSON(),
        user: {
          ...video.user.toJSON(),
          isSubscribed
        },
        streaming: {
          available: hasStreaming,
          qualities,
          supportsHLS: !!video.hlsMasterKey
        }
      }
    });
  } catch (error) {
    console.error('Get video error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch video'
    });
  }
};

/**
 * Enhanced like system with VideoLike model
 */
exports.likeVideo = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const { action } = req.body; // 'like' or 'dislike'

    const video = await Video.findByPk(id);
    if (!video) {
      return res.status(404).json({
        success: false,
        error: 'Video not found'
      });
    }

    // Check for existing like/dislike
    const existingLike = await VideoLike.findOne({
      where: { videoId: id, userId }
    });

    if (existingLike) {
      // Remove existing reaction
      if (existingLike.type === 'like') video.likes -= 1;
      if (existingLike.type === 'dislike') video.dislikes -= 1;

      await existingLike.destroy();

      // If same action, just remove it (toggle)
      if (existingLike.type === action) {
        await video.save();
        return res.json({
          success: true,
          likes: video.likes,
          dislikes: video.dislikes,
          userReaction: null,
          message: 'Reaction removed'
        });
      }
    }

    // Add new reaction
    if (action === 'like') video.likes += 1;
    if (action === 'dislike') video.dislikes += 1;

    await VideoLike.create({
      videoId: id,
      userId,
      type: action
    });

    await video.save();

    res.json({
      success: true,
      likes: video.likes,
      dislikes: video.dislikes,
      userReaction: action,
      message: `Video ${action}d successfully`
    });
  } catch (error) {
    console.error('Like video error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to like video'
    });
  }
};

/**
 * Enhanced getUserVideos with streaming status
 */
exports.getUserVideos = async (req, res) => {
  try {
    const videos = await Video.findAll({
      where: { userId: req.user.id },
      include: [{
        model: User,
        as: 'user',
        attributes: ['id', 'username', 'channelName', 'avatar']
      }],
      order: [['createdAt', 'DESC']]
    });

    // Add streaming status to each video
    const videosWithStatus = videos.map(video => ({
      ...video.toJSON(),
      streamingReady: video.hlsMasterKey || (video.qualities && video.qualities.length > 0),
      processingStatus: video.status
    }));

    res.json({
      success: true,
      videos: videosWithStatus
    });
  } catch (error) {
    console.error('Get user videos error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch user videos'
    });
  }
};