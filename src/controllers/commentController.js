const { Comment, Video, User } = require('../models');

exports.getComments = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;
    
    const { count, rows: comments } = await Comment.findAndCountAll({
      where: {
        videoId: req.params.videoId,
        parentCommentId: null
      },
      include: [{
        model: User,
        as: 'user',
        attributes: ['id', 'username', 'avatar']
      }, {
        model: Comment,
        as: 'replies',
        include: [{
          model: User,
          as: 'user',
          attributes: ['id', 'username', 'avatar']
        }],
        limit: 5,
        order: [['createdAt', 'ASC']]
      }],
      order: [
        ['isPinned', 'DESC'],
        ['createdAt', 'DESC']
      ],
      limit,
      offset
    });
    
    res.json({
      success: true,
      comments,
      total: count,
      page,
      pages: Math.ceil(count / limit),
      hasMore: offset + comments.length < count
    });
  } catch (error) {
    console.error('Get comments error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch comments'
    });
  }
};

exports.addComment = async (req, res) => {
  try {
    const { content, parentCommentId } = req.body;
    const videoId = req.params.videoId;
    
    // Check if video exists
    const video = await Video.findByPk(videoId);
    if (!video) {
      return res.status(404).json({
        success: false,
        error: 'Video not found'
      });
    }
    
    const commentData = {
      content,
      videoId,
      userId: req.user.id
    };
    
    // If this is a reply
    if (parentCommentId) {
      const parentComment = await Comment.findByPk(parentCommentId);
      if (!parentComment) {
        return res.status(404).json({
          success: false,
          error: 'Parent comment not found'
        });
      }
      commentData.parentCommentId = parentCommentId;
      
      // Increment replies count
      parentComment.repliesCount += 1;
      await parentComment.save();
    }
    
    const comment = await Comment.create(commentData);
    
    // Increment video comments count
    video.commentsCount += 1;
    await video.save();
    
    // Load user data
    await comment.reload({
      include: [{
        model: User,
        as: 'user',
        attributes: ['id', 'username', 'avatar']
      }]
    });
    
    res.status(201).json({
      success: true,
      comment
    });
  } catch (error) {
    console.error('Add comment error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to add comment'
    });
  }
};

exports.likeComment = async (req, res) => {
  try {
    const comment = await Comment.findByPk(req.params.id);
    
    if (!comment) {
      return res.status(404).json({
        success: false,
        error: 'Comment not found'
      });
    }
    
    // TODO: Implement proper like system with separate table
    comment.likes += 1;
    await comment.save();
    
    res.json({
      success: true,
      likes: comment.likes,
      message: 'Comment liked successfully'
    });
  } catch (error) {
    console.error('Like comment error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to like comment'
    });
  }
};

exports.deleteComment = async (req, res) => {
  try {
    const comment = await Comment.findByPk(req.params.id);
    
    if (!comment) {
      return res.status(404).json({
        success: false,
        error: 'Comment not found'
      });
    }
    
    // Check ownership
    if (comment.userId !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: 'Not authorized to delete this comment'
      });
    }
    
    // If it's a parent comment with replies, handle them
    if (comment.parentCommentId === null) {
      // Delete all replies first
      await Comment.destroy({
        where: { parentCommentId: comment.id }
      });
    }
    
    await comment.destroy();
    
    res.json({
      success: true,
      message: 'Comment deleted successfully'
    });
  } catch (error) {
    console.error('Delete comment error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete comment'
    });
  }
};

exports.editComment = async (req, res) => {
  try {
    const { content } = req.body;
    const comment = await Comment.findByPk(req.params.id);
    
    if (!comment) {
      return res.status(404).json({
        success: false,
        error: 'Comment not found'
      });
    }
    
    // Check ownership
    if (comment.userId !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: 'Not authorized to edit this comment'
      });
    }
    
    comment.content = content;
    comment.isEdited = true;
    await comment.save();
    
    res.json({
      success: true,
      comment
    });
  } catch (error) {
    console.error('Edit comment error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to edit comment'
    });
  }
};