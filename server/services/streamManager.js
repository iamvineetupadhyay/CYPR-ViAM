const { EventEmitter, once } = require('node:events');
const fs = require('fs');
const path = require('path');
const r2Storage = require('./r2StorageService');
const DBService = require('./dbService');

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
  static initStream({ streamId, roomId, fileName, mimeType, fileSize, totalChunks, ownerEmail }) {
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

    const now = Date.now();
    stream = {
      streamId: cleanStreamId,
      roomId: String(roomId || 'default').toLowerCase().trim(),
      fileName: fileName || 'video.mp4',
      mimeType: mimeType || 'video/mp4',
      fileSize: Number(fileSize) || 0,
      ownerEmail: ownerEmail || null,
      totalChunks: Number(totalChunks) || 1,
      filePath,
      receivedBytes: 0,
      chunksReceived: new Set(),
      arrivals: new EventEmitter(),
      ready: false,
      r2UploadStarted: false,
      status: 'IDLE_UNWATCHED', // 'IDLE_UNWATCHED' | 'PLAYING' | 'EXPIRED'
      createdAt: now,
      lastAccessedAt: now,
      firstPlayedAt: null,
      idleExpiresAt: now + 2 * 3600000,
      watchExpiresAt: null
    };

    activeStreams.set(cleanStreamId, stream);
    return stream;
  }

  /**
   * Called when a room member starts watching / streaming the video.
   * Extends an unexpired upload to its fixed five-hour deadline.
   */
  static onPlaybackStarted(streamId) {
    const stream = this.getStream(streamId);
    if (!stream?.ready) return null;

    stream.lastAccessedAt = Date.now();

    if (stream.status === 'IDLE_UNWATCHED' || !stream.firstPlayedAt) {
      const now = Date.now();
      stream.status = 'PLAYING';
      stream.firstPlayedAt = now;
      stream.watchExpiresAt = (stream.uploadedAt || stream.createdAt) + 5 * 3600000;
      if (stream.persisted) DBService.saveStoredStream(stream);
      console.log(`[StreamManager] 🎬 Playback started for stream ${streamId}. 5-Hour Watch Timer activated (Expires at: ${new Date(stream.watchExpiresAt).toLocaleTimeString()})`);
    }

    return stream;
  }

  /**
   * Writes a binary chunk at a specific byte offset into the stream file.
   */
  static writeChunk({ streamId, startByte, chunkBuffer, chunkIndex, totalChunks, fileName, mimeType, fileSize, roomId, ownerEmail }) {
    let stream = activeStreams.get(streamId);
    if (!stream) {
      stream = this.initStream({
        streamId,
        roomId,
        fileName,
        mimeType,
        fileSize,
        totalChunks,
        ownerEmail
      });
    }

    if (chunkIndex === 0) stream.chunkSize = chunkBuffer.length;
    const offset = Math.max(0, Number(startByte) || 0);
    if (!stream.chunksReceived.has(chunkIndex)) {
      const fd = fs.openSync(stream.filePath, 'r+');
      try {
        let written = 0;
        while (written < chunkBuffer.length) {
          const count = fs.writeSync(fd, chunkBuffer, written, chunkBuffer.length - written, offset + written);
          if (!count) throw new Error('Could not write video data.');
          written += count;
        }
      } finally {
        fs.closeSync(fd);
      }
    }

    const newChunk = chunkIndex === undefined || !stream.chunksReceived.has(Number(chunkIndex));
    if (chunkIndex !== undefined) stream.chunksReceived.add(Number(chunkIndex));
    if (newChunk) stream.arrivals.emit(String(chunkIndex));
    if (newChunk) stream.receivedBytes = Math.min(stream.fileSize, stream.receivedBytes + chunkBuffer.length);
    stream.lastAccessedAt = Date.now();

    // Stream is ready for partial playback as soon as the first chunk (starting at 0) is written!
    if (offset === 0 || stream.chunksReceived.has(0) || stream.receivedBytes > 0) {
      stream.ready = true;
    }

    if (stream.receivedBytes >= stream.fileSize && !stream.uploadedAt) {
      stream.uploadedAt = Date.now();
      stream.idleExpiresAt = stream.uploadedAt + 2 * 3600000;
      if (stream.firstPlayedAt) stream.watchExpiresAt = stream.uploadedAt + 5 * 3600000;
      try {
        DBService.saveVideoUsage(stream, stream.uploadedAt);
        if (stream.pendingWatchMs) DBService.addVideoWatchTime(streamId, stream.pendingWatchMs);
      } catch (error) { console.warn('[Video history]', error.code || error.name); }
    }
    if (stream.uploadedAt && r2Storage.isConfigured() && !stream.r2UploadStarted) {
      stream.r2UploadStarted = true;
      stream.remoteUpload = r2Storage.uploadStream(stream.streamId, stream.filePath, stream.fileName, stream.mimeType, stream.fileSize)
        .then(() => { stream.persisted = true; DBService.saveStoredStream(stream); })
        .catch((err) => { stream.r2UploadStarted = false; console.warn('[StreamManager] R2 upload failed:', err.message); });
    }

    return {
      streamId: stream.streamId,
      ready: stream.ready,
      receivedBytes: stream.receivedBytes,
      fileSize: stream.fileSize,
      percent: stream.fileSize > 0 ? Math.min(100, Math.round((stream.receivedBytes / stream.fileSize) * 100)) : 100,
      chunksReceived: stream.chunksReceived.size,
      totalChunks: stream.totalChunks,
      status: stream.status,
      idleExpiresAt: stream.idleExpiresAt,
      watchExpiresAt: stream.watchExpiresAt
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
    if (stream) return Date.now() < this.expiry(stream) ? stream : null;
    return DBService.getStoredStream(streamId);
  }

  // Concurrent writes can create sparse files. Only read confirmed chunks.
  static async *readRange(stream, start, end, signal) {
    const file = await fs.promises.open(stream.filePath, 'r');
    try {
      for (let offset = start; offset <= end;) {
        signal.throwIfAborted();
        const index = Math.floor(offset / stream.chunkSize);
        if (!stream.chunksReceived.has(index)) {
          await once(stream.arrivals, String(index), {
            signal: AbortSignal.any([signal, AbortSignal.timeout(120000)])
          });
        }
        const limit = Math.min(end + 1, (index + 1) * stream.chunkSize);
        const buffer = Buffer.allocUnsafe(Math.min(limit - offset, 256 * 1024));
        const { bytesRead } = await file.read(buffer, 0, buffer.length, offset);
        if (!bytesRead) throw new Error('Video data unavailable.');
        offset += bytesRead;
        yield buffer.subarray(0, bytesRead);
      }
    } finally {
      await file.close();
    }
  }

  static expiry(stream) {
    return stream.expiresAt || stream.watchExpiresAt || stream.idleExpiresAt;
  }

  static endResponseAtExpiry(stream, body, response) {
    const timeout = setTimeout(() => response.destroy(), Math.max(0, this.expiry(stream) - Date.now()));
    response.once('close', () => { clearTimeout(timeout); body.destroy(); });
  }

  static trackRoomPlayback(streamId, playing) {
    const stream = activeStreams.get(streamId);
    if (!stream?.ready) return;
    const now = Math.min(Date.now(), this.expiry(stream));
    if (stream.playingSince) {
      const elapsed = Math.max(0, now - stream.playingSince);
      if (!stream.uploadedAt) stream.pendingWatchMs = (stream.pendingWatchMs || 0) + elapsed;
      else {
        try { DBService.addVideoWatchTime(streamId, elapsed); }
        catch (error) { console.warn('[Watch time]', error.code || error.name); }
      }
    }
    stream.playingSince = playing && now < this.expiry(stream) ? now : null;
  }

  /**
   * Removes a stream file and unregisters it.
   */
  static async cleanStream(streamId) {
    this.trackRoomPlayback(streamId, false);
    const stream = activeStreams.get(streamId) || DBService.getStoredStream(streamId, true);
    if (!stream) return true;

    try {
      if (stream.filePath && fs.existsSync(stream.filePath)) {
        fs.unlinkSync(stream.filePath);
        console.log(`[StreamManager] 🗑️ Permanently auto-purged stream file: ${stream.filePath}`);
      }
    } catch (err) {
      console.warn(`[StreamManager] Warning deleting stream file ${stream.filePath}:`, err.message);
    }

    const finishRemoval = () => { DBService.deleteStoredStream(streamId); activeStreams.delete(streamId); return true; };
    if (r2Storage.isConfigured()) {
      return Promise.resolve(stream.remoteUpload).then(() => r2Storage.deleteStream(streamId, stream.fileName)).then(finishRemoval).catch((err) => {
        console.warn('[StreamManager] R2 stream purge failed:', err.message);
        return false;
      });
    }
    finishRemoval();
    return Promise.resolve(true);
  }

  /**
   * Removes all streams associated with a particular room.
   */
  static cleanRoomStreams(roomId) {
    if (!roomId) return;
    const cleanRoomId = String(roomId).toLowerCase().trim();

    for (const [streamId, stream] of activeStreams.entries()) {
      if (stream.roomId === cleanRoomId) {
        this.cleanStream(streamId).catch(() => {});
      }
    }
    for (const stream of DBService.getStoredStreams(500)) {
      if (stream.roomId === cleanRoomId) this.cleanStream(stream.streamId).catch(() => {});
    }
  }

  /**
   * Dual-Timer Scheduled Auto-Purge Worker:
   * Purges uploads at their idle or absolute retention deadline.
   */
  static cleanStaleStreams() {
    const now = Date.now();
    for (const [streamId, stream] of activeStreams.entries()) {
      if (stream.playingSince) this.trackRoomPlayback(streamId, Boolean(require('./roomStore').RoomStore.getRoom(stream.roomId)?.users.size));
      if (stream.status === 'IDLE_UNWATCHED' && now >= stream.idleExpiresAt) {
        console.log(`[StreamManager] Idle upload expired: ${streamId}`);
        this.cleanStream(streamId).catch(() => {});
        continue;
      }

      // Rule 2: 5-Hour Watch Party Expiry
      if (stream.status === 'PLAYING' && stream.watchExpiresAt && now >= stream.watchExpiresAt) {
        console.log(`[StreamManager] ⏱️ 5-Hour Co-Watching window expired for stream ${streamId}. Permanently deleting from storage.`);
        this.cleanStream(streamId).catch(() => {});
        continue;
      }

      // Rule 3: Absolute Fallback (Stale after 6 hours regardless of state)
      if (now - stream.lastAccessedAt > 6 * 60 * 60 * 1000) {
        console.log(`[StreamManager] Stale safety timeout reached for stream ${streamId}. Cleaning up.`);
        this.cleanStream(streamId).catch(() => {});
      }
    }
    for (const stream of DBService.getStoredStreams(500)) {
      if (stream.expiresAt && now > stream.expiresAt) this.cleanStream(stream.streamId).catch(() => {});
    }
  }

  static getAllActiveStreams() {
    const list = [];
    const now = Date.now();
    for (const [streamId, s] of activeStreams.entries()) {
      list.push({
        streamId,
        roomId: s.roomId,
        fileName: s.fileName,
        fileSize: s.fileSize,
        receivedBytes: s.receivedBytes,
        percent: s.fileSize ? Math.floor(100 * s.receivedBytes / s.fileSize) : 0,
        mimeType: s.mimeType,
        status: s.status,
        ready: s.ready,
        createdAt: s.createdAt,
        idleExpiresAt: s.idleExpiresAt,
        watchExpiresAt: s.watchExpiresAt,
        minutesRemaining: s.watchExpiresAt ? Math.max(0, Math.round((s.watchExpiresAt - now) / 60000)) : (s.idleExpiresAt ? Math.max(0, Math.round((s.idleExpiresAt - now) / 60000)) : 0)
      });
    }
    for (const stream of DBService.getStoredStreams(500)) {
      if (activeStreams.has(stream.streamId)) continue;
      list.push({ streamId: stream.streamId, roomId: stream.roomId, fileName: stream.fileName, fileSize: stream.fileSize, mimeType: stream.mimeType, status: 'STORED', ready: true, createdAt: stream.createdAt, expiresAt: stream.expiresAt, minutesRemaining: Math.max(0, Math.ceil((stream.expiresAt - now) / 60000)) });
    }
    return list;
  }
}

// Periodic cleanup of stale streams every 60 seconds
const cleanupInterval = setInterval(() => {
  StreamManager.cleanStaleStreams();
}, 60 * 1000);
cleanupInterval.unref();

module.exports = StreamManager;
