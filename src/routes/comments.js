const express = require('express');
const router = express.Router();
const {
  getComments,
  addComment,
  likeComment,
  deleteComment,
  editComment
} = require('../controllers/commentController');
const { protect, optionalAuth } = require('../middleware/auth');

router.get('/:videoId/comments', optionalAuth, getComments);
router.post('/:videoId/comments', protect, addComment);
router.post('/comments/:id/like', protect, likeComment);
router.delete('/comments/:id', protect, deleteComment);
router.put('/comments/:id', protect, editComment);

module.exports = router;