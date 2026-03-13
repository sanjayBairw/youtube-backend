const { Subscription, User, Video } = require('../models');

exports.subscribe = async (req, res) => {
  try {
    const { channelId } = req.body;
    
    if (channelId === req.user.id) {
      return res.status(400).json({
        success: false,
        error: 'Cannot subscribe to yourself'
      });
    }
    
    // Check if channel exists
    const channel = await User.findByPk(channelId);
    if (!channel) {
      return res.status(404).json({
        success: false,
        error: 'Channel not found'
      });
    }
    
    // Check if already subscribed
    const existingSubscription = await Subscription.findOne({
      where: {
        subscriberId: req.user.id,
        channelId: channelId
      }
    });
    
    if (existingSubscription) {
      return res.status(400).json({
        success: false,
        error: 'Already subscribed to this channel'
      });
    }
    
    // Create subscription
    await Subscription.create({
      subscriberId: req.user.id,
      channelId: channelId
    });
    
    // Update subscriber count
    channel.subscribersCount += 1;
    await channel.save();
    
    res.json({
      success: true,
      message: 'Subscribed successfully',
      subscribersCount: channel.subscribersCount
    });
  } catch (error) {
    console.error('Subscribe error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to subscribe'
    });
  }
};

exports.unsubscribe = async (req, res) => {
  try {
    const { channelId } = req.body;
    
    const subscription = await Subscription.findOne({
      where: {
        subscriberId: req.user.id,
        channelId: channelId
      }
    });
    
    if (!subscription) {
      return res.status(400).json({
        success: false,
        error: 'Not subscribed to this channel'
      });
    }
    
    await subscription.destroy();
    
    // Update subscriber count
    const channel = await User.findByPk(channelId);
    if (channel) {
      channel.subscribersCount = Math.max(0, channel.subscribersCount - 1);
      await channel.save();
    }
    
    res.json({
      success: true,
      message: 'Unsubscribed successfully',
      subscribersCount: channel?.subscribersCount || 0
    });
  } catch (error) {
    console.error('Unsubscribe error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to unsubscribe'
    });
  }
};

exports.getSubscriptions = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;
    
    const { count, rows: subscriptions } = await Subscription.findAndCountAll({
      where: { subscriberId: req.user.id },
      include: [{
        model: User,
        as: 'channel',
        attributes: ['id', 'username', 'channelName', 'avatar', 'subscribersCount']
      }],
      order: [['createdAt', 'DESC']],
      limit,
      offset
    });
    
    res.json({
      success: true,
      subscriptions,
      total: count,
      page,
      pages: Math.ceil(count / limit),
      hasMore: offset + subscriptions.length < count
    });
  } catch (error) {
    console.error('Get subscriptions error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch subscriptions'
    });
  }
};

exports.getSubscribedChannels = async (req, res) => {
  try {
    const subscriptions = await Subscription.findAll({
      where: { subscriberId: req.user.id },
      include: [{
        model: User,
        as: 'channel',
        attributes: ['id', 'username', 'channelName', 'avatar', 'subscribersCount']
      }],
      order: [['createdAt', 'DESC']]
    });
    
    const channels = subscriptions.map(sub => sub.channel);
    
    res.json({
      success: true,
      channels
    });
  } catch (error) {
    console.error('Get subscribed channels error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch subscribed channels'
    });
  }
};

exports.getChannelDetails = async (req, res) => {
  try {
    const channel = await User.findByPk(req.params.channelId, {
      attributes: ['id', 'username', 'channelName', 'avatar', 'coverImage', 'bio', 'subscribersCount', 'videosCount', 'totalViews', 'isVerified', 'createdAt']
    });
    
    if (!channel) {
      return res.status(404).json({
        success: false,
        error: 'Channel not found'
      });
    }
    
    // Get channel videos
    const videos = await Video.findAll({
      where: {
        userId: channel.id,
        isPublished: true,
        isPrivate: false
      },
      order: [['createdAt', 'DESC']],
      limit: 20
    });
    
    // Check if current user is subscribed
    let isSubscribed = false;
    if (req.user) {
      const subscription = await Subscription.findOne({
        where: {
          subscriberId: req.user.id,
          channelId: channel.id
        }
      });
      isSubscribed = !!subscription;
    }
    
    res.json({
      success: true,
      channel: {
        ...channel.toJSON(),
        isSubscribed
      },
      videos
    });
  } catch (error) {
    console.error('Get channel details error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch channel details'
    });
  }
};