const { DataTypes } = require('sequelize');
const sequelize = require('../config/database').sequelize;

const Video = sequelize.define('Video', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  title: {
    type: DataTypes.STRING,
    allowNull: false,
    validate: {
      len: [5, 200]
    }
  },
  description: {
    type: DataTypes.TEXT
  },
  videoKey: {
    type: DataTypes.STRING,
    allowNull: false
  },
  thumbnailKey: {
    type: DataTypes.STRING
  },
  duration: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  views: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  likes: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  dislikes: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  commentCount: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  status: {
    type: DataTypes.ENUM('processing', 'ready', 'failed'),
    defaultValue: 'processing'
  },
  visibility: {
    type: DataTypes.ENUM('public', 'private', 'unlisted'),
    defaultValue: 'public'
  },

  // ENHANCED FOR STREAMING:
  qualities: {
    type: DataTypes.JSON,
    defaultValue: [] // Format: [{quality: '360p', key: 'path/to/360p.m3u8', bitrate: 600000}]
  },

  // HLS streaming support
  hlsMasterKey: {
    type: DataTypes.STRING, // Path to master.m3u8
    allowNull: true
  },

  // Adaptive streaming
  hasAdaptiveStreams: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  },

  // Thumbnails
  thumbnails: {
    type: DataTypes.JSON,
    defaultValue: [] // Array of thumbnail paths/timestamps
  },

  // Playback analytics
  averageWatchTime: {
    type: DataTypes.FLOAT,
    defaultValue: 0
  },
  completionRate: {
    type: DataTypes.FLOAT,
    defaultValue: 0
  },

  // Video metadata
  codec: {
    type: DataTypes.STRING
  },
  width: {
    type: DataTypes.INTEGER
  },
  height: {
    type: DataTypes.INTEGER
  },
  fileSize: {
    type: DataTypes.BIGINT // in bytes
  },

  tags: {
    type: DataTypes.JSON,
    defaultValue: []
  },
  category: {
    type: DataTypes.STRING
  }
}, {
  timestamps: true,
  indexes: [
    {
      fields: ['status']
    },
    {
      fields: ['userId'] // Make sure you have this association
    }
  ]
});

module.exports = Video;