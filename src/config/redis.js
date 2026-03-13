const redis = require('redis');
const logger = require('./logger');

let redisClient = null;

const connectRedis = async () => {
  try {
    // Only create client if Redis is available
    redisClient = redis.createClient({
      socket: {
        host: process.env.REDIS_HOST || 'localhost',
        port: process.env.REDIS_PORT || 6379,
        // Add timeout and disable auto-reconnect
        connectTimeout: 5000, // 5 second timeout
        reconnectStrategy: (retries) => {
          if (retries > 2) {
            console.log('⚠️ Redis not available, skipping cache');
            return false; // Stop retrying
          }
          return 1000; // Wait 1 second between retries
        }
      }
    });

    // Add event listeners
    redisClient.on('error', (err) => {
      console.log('⚠️ Redis error (non-fatal):', err.message);
    });

    redisClient.on('connect', () => {
      console.log('✅ Redis connected successfully');
    });

    // Try to connect with timeout
    await Promise.race([
      redisClient.connect(),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Redis connection timeout')), 5000)
      )
    ]);

    return redisClient;
  } catch (error) {
    console.log('⚠️ Redis connection failed, continuing without cache:', error.message);
    redisClient = null;
    return null; // Return null instead of throwing
  }
};

// Create a mock Redis client for when Redis is not available
const createMockRedis = () => {
  return {
    get: async (key) => null,
    set: async (key, value) => true,
    setEx: async (key, ttl, value) => true,
    del: async (key) => true,
    exists: async (key) => false,
    ping: async () => 'PONG (mock)',
    isReady: false,
    connect: async () => true,
    disconnect: async () => true,
    on: () => {}
  };
};

// Export both real and mock clients
module.exports = {
  connectRedis,
  getRedisClient: () => redisClient || createMockRedis()
};