const express = require('express');
const router = express.Router();
const {
  subscribe,
  unsubscribe,
  getSubscriptions,
  getSubscribedChannels,
  getChannelDetails
} = require('../controllers/subscriptionController');
const { protect } = require('../middleware/auth');

router.post('/subscribe', protect, subscribe);
router.post('/unsubscribe', protect, unsubscribe);
router.get('/', protect, getSubscriptions);
router.get('/channels', protect, getSubscribedChannels);
router.get('/channel/:channelId', optionalAuth, getChannelDetails);

module.exports = router;