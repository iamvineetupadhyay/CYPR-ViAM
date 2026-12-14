const express = require('express');
const router = express.Router();
const StreamController = require('../controllers/streamController');
const { authenticateToken } = require('../middleware/authMiddleware');
const { streamUploadRateLimiter, proxyStreamRateLimiter, speedTestRateLimiter } = require('../middleware/rateLimiter');

// Dedicated raw parser for chunk uploads up to 30MB per chunk
const rawChunkParser = express.raw({
  type: ['application/octet-stream', 'video/*', 'application/x-binary'],
  limit: '35mb'
});

router.post('/upload-chunk', streamUploadRateLimiter, authenticateToken, rawChunkParser, StreamController.uploadChunk);
router.post('/speed-test', speedTestRateLimiter, rawChunkParser, StreamController.speedTest);
router.get('/quota', authenticateToken, StreamController.getQuota);
router.post('/consume-quota', authenticateToken, StreamController.consumeQuota);
router.get('/video/:streamId', StreamController.streamVideo);
router.post('/video/:streamId/access', authenticateToken, StreamController.grantVideoAccess);
router.get('/status/:streamId', authenticateToken, StreamController.getStreamStatus);
router.get('/proxy', proxyStreamRateLimiter, StreamController.proxyStream);

module.exports = router;
