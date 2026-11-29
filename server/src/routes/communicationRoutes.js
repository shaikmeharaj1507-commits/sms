const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
  getMessages,
  sendMessage,
  getThreads,
} = require('../controllers/communicationController');

router.use(protect);

router.route('/messages')
  .get(getMessages)
  .post(sendMessage);

router.route('/threads')
  .get(getThreads);

module.exports = router;
