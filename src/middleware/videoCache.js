// Cache middleware for video segments
const cache = require('memory-cache');

const videoCache = (duration) => {
  return (req, res, next) => {
    const key = '__express__' + req.originalUrl || req.url;
    const cachedContent = cache.get(key);

    if (cachedContent) {
      res.set('X-Cache', 'HIT');
      res.send(cachedContent);
      return;
    } else {
      res.sendResponse = res.send;
      res.send = (body) => {
        if (res.statusCode === 200) {
          cache.put(key, body, duration * 1000);
        }
        res.sendResponse(body);
      };
      res.set('X-Cache', 'MISS');
      next();
    }
  };
};

module.exports = videoCache;

// Use it in routes:
// router.get('/:id/hls/:segment', videoCache(3600), getHLSManifest);