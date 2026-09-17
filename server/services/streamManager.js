const fs = require('fs');
const path = require('path');

const STREAMS_DIR = path.join(__dirname, '../uploads/streams');

// Ensure streams cache directory exists
if (!fs.existsSync(STREAMS_DIR)) {
  fs.mkdirSync(STREAMS_DIR, { recursive: true });
}

// In-memory registry for active room video streams
// streamId -> { streamId, roomId, fileName, mimeType, fileSize, filePath, receivedBytes, totalChunks, chunksReceived, ready, createdAt, lastAccessedAt }
const activeStreams = new Map();

class StreamManager {
  static getStreamsDir() {
    return STREAMS_DIR;
  }

  /**
   * Initializes or retrieves an active stream record.
   * Allocates an initial file on disk for chunked writing.
   */
  static initStream({ streamId, roomId, fileName, mimeType, fileSize, totalChunks }) {
    const cleanStreamId = String(streamId || '').trim();
    if (!cleanStreamId) throw new Error('Invalid streamId');

    let stream = activeStreams.get(cleanStreamId);
    if (stream) {
      stream.lastAccessedAt = Date.now();
      return stream;
    }

    const safeExt = path.extname(fileName || '') || '.mp4';
    const filePath = path.join(STREAMS_DIR, `${cleanStreamId}${safeExt}`);

    // Create or truncate the file for random access writing
    const fd = fs.openSync(filePath, 'w');
    fs.closeSync(fd);

    stream = {
      streamId: cleanStreamId,
      roomId: String(roomId || 'default').toLowerCase().trim(),
      fileName: fileName || 'video.mp4',
      mimeType: mimeType || 'video/mp4',
      fileSize: Number(fileSize) || 0,
      totalChunks: Number(totalChunks) || 1,
      filePath,
      receivedBytes: 0,
      chunksReceived: new Set(),
      ready: false,
      createdAt: Date.now(),
      lastAccessedAt: Date.now()
    };

    activeStreams.set(cleanStreamId, stream);
    return stream;
  }

  /**
   * Writes a binary chunk at a specific byte offset into the stream file.
   */
  static writeChunk({ streamId, startByte, chunkBuffer, chunkIndex, totalChunks, fileName, mimeType, fileSize, roomId }) {
    let stream = activeStreams.get(streamId);
    if (!stream) {
      stream = this.initStream({
        streamId,
        roomId,
        fileName,
        mimeType,
        fileSize,
        totalChunks
      });
    }

    const offset = Math.max(0, Number(startByte) || 0);
    const fd = fs.openSync(stream.filePath, 'r+');
    try {
      fs.writeSync(fd, chunkBuffer, 0, chunkBuffer.length, offset);
    } finally {
      fs.closeSync(fd);
    }

    if (chunkIndex !== undefined) {
      stream.chunksReceived.add(Number(chunkIndex));
    }

    stream.receivedBytes = Math.min(stream.fileSize, stream.receivedBytes + chunkBuffer.length);
    stream.lastAccessedAt = Date.now();

    // Stream is ready for partial playback as soon as the first chunk (starting at 0) is written!
    if (offset === 0 || stream.chunksReceived.has(0) || stream.receivedBytes > 0) {
      stream.ready = true;
    }

    return {
      streamId: stream.streamId,
      ready: stream.ready,
      receivedBytes: stream.receivedBytes,
      fileSize: stream.fileSize,
      percent: stream.fileSize > 0 ? Math.min(100, Math.round((stream.receivedBytes / stream.fileSize) * 100)) : 100,
      chunksReceived: stream.chunksReceived.size,
      totalChunks: stream.totalChunks
    };
  }

  /**
   * Retrieves stream metadata by streamId.
   */
  static getStream(streamId) {
    const stream = activeStreams.get(streamId);
    if (stream) {
      stream.lastAccessedAt = Date.now();
    }
    return stream;
  }

  /**
   * Removes a stream file and unregisters it.
   */
  static cleanStream(streamId) {
    const stream = activeStreams.get(streamId);
    if (!stream) return;

    try {
      if (fs.existsSync(stream.filePath)) {
        fs.unlinkSync(stream.filePath);
      }
    } catch (err) {
      console.warn(`[StreamManager] Warning deleting stream file ${stream.filePath}:`, err.message);
    }

    activeStreams.delete(streamId);
  }

  /**
   * Removes all streams associated with a particular room.
   */
  static cleanRoomStreams(roomId) {
    if (!roomId) return;
    const cleanRoomId = String(roomId).toLowerCase().trim();

    for (const [streamId, stream] of activeStreams.entries()) {
      if (stream.roomId === cleanRoomId) {
        this.cleanStream(streamId);
      }
    }
  }

  /**
   * Cleans up stale streams older than maxAgeMs (default 6 hours).
   */
  static cleanStaleStreams(maxAgeMs = 6 * 60 * 60 * 1000) {
    const now = Date.now();
    for (const [streamId, stream] of activeStreams.entries()) {
      if (now - stream.lastAccessedAt > maxAgeMs) {
        console.log(`[StreamManager] Auto-cleaning stale stream: ${streamId}`);
        this.cleanStream(streamId);
      }
    }
  }
}

// Periodic cleanup of stale streams every hour
const cleanupInterval = setInterval(() => {
  StreamManager.cleanStaleStreams();
}, 60 * 60 * 1000);
cleanupInterval.unref();

module.exports = StreamManager;
