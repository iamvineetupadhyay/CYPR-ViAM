const express = require('express');
const router = express.Router();
const StreamController = require('../controllers/streamController');

// Dedicated raw parser for chunk uploads up to 30MB per chunk
const rawChunkParser = express.raw({
  type: ['application/octet-stream', 'video/*', 'application/x-binary'],
  limit: '35mb'
});

router.post('/upload-chunk', rawChunkParser, StreamController.uploadChunk);
router.get('/video/:streamId', StreamController.streamVideo);
router.get('/status/:streamId', StreamController.getStreamStatus);

module.exports = router;
