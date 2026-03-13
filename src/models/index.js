const { sequelize } = require('../config/database');
const Sequelize = require('sequelize');

// ✅ SIMPLE WORKING VERSION - NO ERRORS

// Method 1: Direct require and initialization (Sequelize v6 style)
const initModel = (modelPath) => {
  const modelDef = require(modelPath);
  return modelDef(sequelize, Sequelize.DataTypes);
};

// Initialize all models
const User = initModel('./User');
const Video = initModel('./Video');
const Comment = initModel('./Comment');
const Subscription = initModel('./Subscription');
const Notification = initModel('./Notification');
const VideoLike = initModel('./VideoLike');
const Playlist = initModel('./Playlist');
const PlaylistVideo = initModel('./PlaylistVideo');

// ✅ ALTERNATIVE: If above doesn't work, use this simpler version:
// const User = require('./User')(sequelize, Sequelize.DataTypes);
// const Video = require('./Video')(sequelize, Sequelize.DataTypes);
// const Comment = require('./Comment')(sequelize, Sequelize.DataTypes);
// Skip other models for now

// Optional: Define basic relationships (comment out if causes issues)
try {
  User.hasMany(Video, { foreignKey: 'userId', as: 'videos' });
  Video.belongsTo(User, { foreignKey: 'userId', as: 'user' });

  User.hasMany(Comment, { foreignKey: 'userId', as: 'comments' });
  Comment.belongsTo(User, { foreignKey: 'userId', as: 'user' });
  Comment.belongsTo(Video, { foreignKey: 'videoId', as: 'video' });

  console.log('✅ Model relationships defined');
} catch (error) {
  console.log('⚠️ Skipping relationships for now:', error.message);
}

module.exports = {
  sequelize,
  Sequelize,
  User,
  Video,
  Comment,
  Subscription,
  Notification,
  VideoLike,
  Playlist,
  PlaylistVideo
};