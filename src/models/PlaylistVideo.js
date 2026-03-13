module.exports = (sequelize, DataTypes) => {
  const PlaylistVideo = sequelize.define('PlaylistVideo', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    playlistId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'playlists',
        key: 'id'
      }
    },
    videoId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'videos',
        key: 'id'
      }
    },
    position: {
      type: DataTypes.INTEGER,
      defaultValue: 0
    },
    addedAt: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW
    }
  }, {
    tableName: 'playlist_videos',
    timestamps: true,
    underscored: true,
    indexes: [
      {
        unique: true,
        fields: ['playlist_id', 'video_id']
      }
    ]
  });

  return PlaylistVideo;
};