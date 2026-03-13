const Video = require('../models/Video');
const fs = require('fs');
const path = require('path');

class VideoStreamingService {

  // Progressive download with range headers
  async streamVideo(videoId, quality = 'original', req, res) {
    try {
      const video = await Video.findByPk(videoId);
      if (!video || video.status !== 'ready') {
        throw new Error('Video not available');
      }

      // Get the appropriate quality file
      let videoPath;
      if (quality === 'original') {
        videoPath = video.videoKey;
      } else {
        const qualityInfo = video.qualities.find(q => q.quality === quality);
        if (!qualityInfo) {
          throw new Error('Requested quality not available');
        }
        videoPath = qualityInfo.key;
      }

      const fullPath = path.join(process.cwd(), videoPath);
      const stat = fs.statSync(fullPath);
      const fileSize = stat.size;

      // Handle range requests
      const range = req.headers.range;

      if (range) {
        const parts = range.replace(/bytes=/, "").split("-");
        const start = parseInt(parts[0], 10);
        const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
        const chunkSize = (end - start) + 1;

        const headers = {
          'Content-Range': `bytes ${start}-${end}/${fileSize}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': chunkSize,
          'Content-Type': this.getContentType(videoPath),
          'Cache-Control': 'public, max-age=31536000'
        };

        res.writeHead(206, headers);
        const stream = fs.createReadStream(fullPath, { start, end });
        stream.pipe(res);
      } else {
        const headers = {
          'Content-Length': fileSize,
          'Content-Type': this.getContentType(videoPath),
          'Cache-Control': 'public, max-age=31536000'
        };
        res.writeHead(200, headers);
        fs.createReadStream(fullPath).pipe(res);
      }
    } catch (error) {
      console.error('Streaming error:', error);
      res.status(500).json({ error: 'Error streaming video' });
    }
  }

  // Serve HLS manifest
  async serveHLSManifest(videoId, req, res) {
    try {
      const video = await Video.findByPk(videoId);
      if (!video.hlsMasterKey) {
        return res.status(404).json({ error: 'HLS not available' });
      }

      const manifestPath = path.join(process.cwd(), video.hlsMasterKey);

      if (req.params.segment) {
        // Serve individual segment
        const segmentPath = path.join(
          path.dirname(manifestPath),
          req.params.segment
        );

        if (fs.existsSync(segmentPath)) {
          const ext = path.extname(segmentPath);
          res.setHeader('Content-Type',
            ext === '.m3u8' ? 'application/vnd.apple.mpegurl' : 'video/MP2T'
          );
          fs.createReadStream(segmentPath).pipe(res);
        } else {
          res.status(404).json({ error: 'Segment not found' });
        }
      } else {
        // Serve master manifest
        res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
        fs.createReadStream(manifestPath).pipe(res);
      }
    } catch (error) {
      res.status(500).json({ error: 'Error serving HLS' });
    }
  }

  // Get available qualities
  async getAvailableQualities(videoId) {
    const video = await Video.findByPk(videoId, {
      attributes: ['qualities', 'hasAdaptiveStreams']
    });

    const qualities = [{ quality: 'original', label: 'Original' }];

    if (video.qualities && video.qualities.length > 0) {
      qualities.push(...video.qualities.map(q => ({
        quality: q.quality,
        label: q.quality.toUpperCase(),
        bitrate: q.bitrate
      })));
    }

    return qualities;
  }

  // Track playback
  async trackPlayback(videoId, userId, timeWatched) {
    const video = await Video.findByPk(videoId);

    // Update views if this is first time watching
    if (timeWatched > 10) { // Watched at least 10 seconds
      await video.increment('views', { by: 1 });

      // Update average watch time
      const newAvg = (video.averageWatchTime * (video.views - 1) + timeWatched) / video.views;
      video.averageWatchTime = newAvg;

      // Update completion rate
      if (timeWatched >= video.duration * 0.9) { // Watched 90% of video
        video.completionRate = ((video.completionRate || 0) + 1) / video.views;
      }

      await video.save();
    }

    // You might want to store detailed playback data in a separate table
    return { success: true };
  }

  getContentType(filePath) {
    const ext = path.extname(filePath).toLowerCase();
    const mimeTypes = {
      '.mp4': 'video/mp4',
      '.webm': 'video/webm',
      '.mov': 'video/quicktime',
      '.avi': 'video/x-msvideo',
      '.m3u8': 'application/vnd.apple.mpegurl',
      '.ts': 'video/MP2T'
    };
    return mimeTypes[ext] || 'application/octet-stream';
  }
}

module.exports = new VideoStreamingService();