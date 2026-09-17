const fs = require('fs');
const path = require('path');
const StreamManager = require('../services/streamManager');

/**
 * Controller handling local-to-network high-speed video chunking & RFC 7233 range streaming
 */
class StreamController {
  /**
   * POST /api/stream/upload-chunk
   * Receives a binary chunk of the local video file and writes it to disk.
   */
  static async uploadChunk(req, res) {
    try {
      const streamId = req.headers['x-stream-id'];
      if (!streamId) {
        return res.status(400).json({ error: 'Missing x-stream-id header' });
      }

      const chunkBuffer = req.body;
      if (!chunkBuffer || !Buffer.isBuffer(chunkBuffer) || chunkBuffer.length === 0) {
        return res.status(400).json({ error: 'Empty or invalid chunk buffer' });
      }

      const roomId = req.headers['x-room-id'] || 'default';
      const startByte = parseInt(req.headers['x-start-byte'] || '0', 10);
      const chunkIndex = parseInt(req.headers['x-chunk-index'] || '0', 10);
      const totalChunks = parseInt(req.headers['x-total-chunks'] || '1', 10);
      const fileSize = parseInt(req.headers['x-file-size'] || `${chunkBuffer.length}`, 10);
      const rawFileName = req.headers['x-file-name'] || 'video.mp4';
      const fileName = decodeURIComponent(rawFileName);
      const mimeType = req.headers['x-mime-type'] || 'video/mp4';

      const result = StreamManager.writeChunk({
        streamId,
        roomId,
        startByte,
        chunkBuffer,
        chunkIndex,
        totalChunks,
        fileSize,
        fileName,
        mimeType
      });

      return res.json({
        success: true,
        streamId: result.streamId,
        ready: result.ready,
        percent: result.percent,
        receivedBytes: result.receivedBytes,
        fileSize: result.fileSize
      });
    } catch (err) {
      console.error('[StreamController uploadChunk Error]', err);
      return res.status(500).json({ error: err.message || 'Failed to process chunk upload' });
    }
  }

  /**
   * GET /api/stream/video/:streamId
   * High-Performance RFC 7233 HTTP Range Video Streaming Endpoint
   * Supports instant random-access seeking for all room members across any network.
   */
  static async streamVideo(req, res) {
    try {
      const { streamId } = req.params;
      const stream = StreamManager.getStream(streamId);

      if (!stream || !fs.existsSync(stream.filePath)) {
        return res.status(404).json({ error: 'Stream not found or expired' });
      }

      const stat = fs.statSync(stream.filePath);
      const totalSize = stream.fileSize || stat.size;

      // Ensure we have at least some data written
      if (stat.size === 0 && totalSize === 0) {
        return res.status(503).json({ error: 'Stream buffer initializing...' });
      }

      const range = req.headers.range;
      const mimeType = stream.mimeType || 'video/mp4';

      if (range) {
        // Parse HTTP Range: bytes=start-end
        const parts = range.replace(/bytes=/, '').split('-');
        const start = parseInt(parts[0], 10);
        let end = parts[1] ? parseInt(parts[1], 10) : totalSize - 1;

        // If client asks for end beyond what is currently written on disk, clamp to current written size - 1
        if (end >= stat.size) {
          end = stat.size - 1;
        }

        if (start > end || start >= totalSize) {
          res.setHeader('Content-Range', `bytes */${totalSize}`);
          return res.status(416).end();
        }

        const chunkSize = (end - start) + 1;
        const fileStream = fs.createReadStream(stream.filePath, { start, end });

        res.writeHead(206, {
          'Content-Range': `bytes ${start}-${end}/${totalSize}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': chunkSize,
          'Content-Type': mimeType,
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Access-Control-Allow-Origin': '*'
        });

        // Clean up file descriptor if client disconnects or aborts
        req.on('close', () => {
          fileStream.destroy();
        });

        fileStream.pipe(res);
      } else {
        // Full content request (initial probe or metadata fetch)
        res.writeHead(200, {
          'Content-Length': stat.size,
          'Content-Type': mimeType,
          'Accept-Ranges': 'bytes',
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Access-Control-Allow-Origin': '*'
        });

        const fileStream = fs.createReadStream(stream.filePath);
        req.on('close', () => {
          fileStream.destroy();
        });
        fileStream.pipe(res);
      }
    } catch (err) {
      console.error('[StreamController streamVideo Error]', err);
      if (!res.headersSent) {
        res.status(500).json({ error: 'Streaming error occurred' });
      }
    }
  }

  /**
   * GET /api/stream/status/:streamId
   * Returns current buffer percentage and stream status
   */
  static async getStreamStatus(req, res) {
    try {
      const { streamId } = req.params;
      const stream = StreamManager.getStream(streamId);

      if (!stream) {
        return res.status(404).json({ error: 'Stream not found' });
      }

      return res.json({
        streamId: stream.streamId,
        ready: stream.ready,
        percent: stream.fileSize > 0 ? Math.min(100, Math.round((stream.receivedBytes / stream.fileSize) * 100)) : 100,
        receivedBytes: stream.receivedBytes,
        fileSize: stream.fileSize,
        fileName: stream.fileName,
        mimeType: stream.mimeType
      });
    } catch (err) {
      console.error('[StreamController getStreamStatus Error]', err);
      return res.status(500).json({ error: 'Failed to retrieve stream status' });
    }
  }
}

module.exports = StreamController;
