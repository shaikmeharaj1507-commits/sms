const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
  streamMessages,
  getMessages,
  sendMessage,
  getThreads,
  lookupStudentForMessaging,
} = require('../controllers/communicationController');

// SSE real-time stream (authenticates JWT via ?token= or Bearer header)
router.get('/stream', streamMessages);

router.use(protect);

router.get('/verify-student', lookupStudentForMessaging);

router.route('/messages')
  .get(getMessages)
  .post(sendMessage);

router.route('/threads')
  .get(getThreads);

module.exports = router;
