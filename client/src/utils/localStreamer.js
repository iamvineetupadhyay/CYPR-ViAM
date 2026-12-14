import { SERVER_URL } from './apiUrl';

/**
 * LocalStreamer — High-throughput background video chunking & streaming engine.
 * Allows a host to stream any local downloaded video (MP4, WebM, MKV, etc.)
 * directly to room members across any network with instant playback & smooth HTTP range streaming.
 */

// Global registry of active background streams
const activeTransmitters = new Map();

export class LocalStreamTransmitter {
  constructor(file, roomId, onProgress) {
    this.file = file;
    this.fileSize = file?.size || 0;
    this.roomId = (roomId || 'default').toLowerCase().trim();
    this.onProgress = onProgress;
    this.aborted = false;
    this.activeControllers = new Set();

    // Stream Identifiers & Config
    const sanitizedRoom = this.roomId.replace(/[^a-zA-Z0-9_-]/g, '') || 'room';
    this.streamId = `stream_${sanitizedRoom}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    this.fileName = file?.name || 'video.mp4';
    let detectedMime = file?.type;
    if (!detectedMime) {
      const lower = (this.fileName || '').toLowerCase();
      if (lower.endsWith('.mkv')) detectedMime = 'video/x-matroska';
      else if (lower.endsWith('.webm')) detectedMime = 'video/webm';
      else if (lower.endsWith('.mov')) detectedMime = 'video/quicktime';
      else detectedMime = 'video/mp4';
    }
    this.mimeType = detectedMime;

    // 4MB chunk size for smooth streaming and quick first-byte playback
    this.chunkSize = 4 * 1024 * 1024;
    this.totalChunks = Math.max(1, Math.ceil(this.fileSize / this.chunkSize));


    // Remote HTTP range stream URL accessible to all peers on any network
    this.streamUrl = `${SERVER_URL}/api/stream/video/${this.streamId}`;

    this.uploadedBytes = 0;
    this.uploadedChunks = 0;
    this.speedMbps = 0;
    this.isReady = false;
    this.startTime = Date.now();
    this.lastProgressTime = Date.now();
    this.lastUploadedBytes = 0;
  }

  async uploadSingleChunk(chunkIndex) {
    if (this.aborted) return;

    const startByte = chunkIndex * this.chunkSize;
    const endByte = Math.min(this.fileSize, startByte + this.chunkSize);
    const chunkBlob = this.file.slice(startByte, endByte);

    const controller = new AbortController();
    this.activeControllers.add(controller);
    const timeout = setTimeout(() => controller.abort(), 120000);

    try {
      const response = await fetch(`${SERVER_URL}/api/stream/upload-chunk`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/octet-stream',
          'x-stream-id': this.streamId,
          'x-room-id': this.roomId,
          'x-start-byte': String(startByte),
          'x-chunk-index': String(chunkIndex),
          'x-total-chunks': String(this.totalChunks),
          'x-file-size': String(this.fileSize),
          'x-file-name': encodeURIComponent(this.fileName),
          'x-mime-type': this.mimeType,
          'Authorization': `Bearer ${sessionStorage.getItem('cypr_auth_token') || localStorage.getItem('cypr_auth_token') || ''}`
        },
        body: chunkBlob,
        signal: controller.signal
      });

      if (!response.ok) {
        let message = `Chunk ${chunkIndex} upload failed with status ${response.status}`;
        let code;
        let resetAt;
        try {
          const result = await response.json();
          message = result.error || message;
          code = result.code;
          resetAt = result.quota?.resetAt;
        } catch {}
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('cypr-stream-error', { detail: { streamId: this.streamId, message } }));
        }
        throw Object.assign(new Error(message), { retryable: response.status >= 500, code, resetAt });
      }

      const uploadResult = await response.json();
      if (uploadResult?.accessToken) {
        this.streamUrl = `${SERVER_URL}/api/stream/video/${this.streamId}?token=${encodeURIComponent(uploadResult.accessToken)}`;
      }
      if (typeof window !== 'undefined' && chunkIndex === 0) {
        window.dispatchEvent(new Event('user-quota-updated'));
      }

      this.uploadedBytes += chunkBlob.size;
      this.uploadedChunks++;

      // Once chunk 0 (video metadata & initial keyframes) is uploaded, the stream is ready for remote members
      if (chunkIndex === 0 || this.uploadedChunks >= 1) {
        this.isReady = true;
      }

      // Calculate instantaneous throughput speed in MB/s
      const now = Date.now();
      const timeDeltaSec = (now - this.lastProgressTime) / 1000;
      if (timeDeltaSec >= 0.5) {
        const bytesDelta = this.uploadedBytes - this.lastUploadedBytes;
        this.speedMbps = Number(((bytesDelta / (1024 * 1024)) / timeDeltaSec).toFixed(1));
        this.lastProgressTime = now;
        this.lastUploadedBytes = this.uploadedBytes;
      }

      const percent = this.fileSize > 0
        ? Math.min(100, Math.round((this.uploadedBytes / this.fileSize) * 100))
        : 100;

      this.notifyProgress({
        streamId: this.streamId,
        isReady: this.isReady,
        percent,
        uploadedBytes: this.uploadedBytes,
        totalBytes: this.fileSize,
        speedMbps: this.speedMbps,
        fileName: this.fileName,
        streamUrl: this.streamUrl,
        isComplete: this.uploadedChunks >= this.totalChunks
      });
    } finally {
      clearTimeout(timeout);
      this.activeControllers.delete(controller);
    }
  }

  notifyProgress(data) {
    this.progress = data;
    if (this.onProgress) {
      try {
        this.onProgress(data);
      } catch (e) {
        console.warn('[LocalStreamer onProgress error]', e);
      }
    }

    // Also dispatch global window event so any UI component can observe progress
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('cypr-stream-progress', { detail: data }));
    }
  }

  async start() {
    console.log(`📡 [LocalStreamer] Starting stream ${this.streamId} (${(this.fileSize / (1024 * 1024)).toFixed(1)} MB, ${this.totalChunks} chunks)`);

    // Prioritize chunk 0 first so video header & initial frames are available immediately
    try {
      await this.uploadSingleChunk(0);
    } catch (err) {
      if (this.aborted) return;
      if (err.retryable === false) throw err;
      console.error('[LocalStreamer] Initial chunk upload failed, retrying...', err);
      try {
        await this.uploadSingleChunk(0);
      } catch (retryErr) {
        console.error('[LocalStreamer] Fatal error uploading initial chunk:', retryErr);
        throw retryErr;
      }
    }

    // Upload remaining chunks with a concurrent worker pool (3 parallel workers)
    const remainingIndices = [];
    for (let i = 1; i < this.totalChunks; i++) {
      remainingIndices.push(i);
    }

    // MP4 indexes often live at the end of the file.
    if (remainingIndices.length > 2) remainingIndices.splice(1, 0, remainingIndices.pop());
    const CONCURRENCY = 3;
    const retries = new Map();
    const worker = async () => {
      while (remainingIndices.length > 0 && !this.aborted) {
        const nextIndex = remainingIndices.shift();
        if (nextIndex === undefined) break;
        try {
          await this.uploadSingleChunk(nextIndex);
        } catch (err) {
          if (!this.aborted) {
            const attempts = (retries.get(nextIndex) || 0) + 1;
            if (err.retryable === false || attempts >= 3) throw err;
            retries.set(nextIndex, attempts);
            console.warn(`[LocalStreamer] Chunk ${nextIndex} failed, re-queueing:`, err.message);
            remainingIndices.unshift(nextIndex);
            // Brief pause before retry
            await new Promise(r => setTimeout(r, 800));
          }
        }
      }
    };

    const workers = [];
    const count = Math.min(CONCURRENCY, remainingIndices.length);
    for (let w = 0; w < count; w++) {
      workers.push(worker());
    }

    await Promise.all(workers);

    if (!this.aborted && this.uploadedChunks >= this.totalChunks) {
      console.log(`✅ [LocalStreamer] Stream ${this.streamId} 100% uploaded and fully synchronized!`);
      this.notifyProgress({
        streamId: this.streamId,
        isReady: true,
        percent: 100,
        uploadedBytes: this.fileSize,
        totalBytes: this.fileSize,
        speedMbps: 0,
        fileName: this.fileName,
        streamUrl: this.streamUrl,
        isComplete: true
      });
    }
  }

  abort() {
    this.aborted = true;
    for (const ctrl of this.activeControllers) {
      try {
        ctrl.abort();
      } catch (e) {}
    }
    this.activeControllers.clear();
    activeTransmitters.delete(this.streamId);
    console.log(`🛑 [LocalStreamer] Stream ${this.streamId} aborted.`);
  }
}

/**
 * Initiates local file streaming to room members across any network.
 */
export function startLocalStream(file, roomId, onProgress, accountId) {
  // Abort any existing stream for this room to conserve bandwidth
  for (const [id, tx] of activeTransmitters.entries()) {
    if (tx.roomId === (roomId || 'default').toLowerCase().trim()) {
      tx.abort();
    }
  }

  const transmitter = new LocalStreamTransmitter(file, roomId, onProgress);
  transmitter.accountId = accountId;
  activeTransmitters.set(transmitter.streamId, transmitter);

  // Run upload in background (non-blocking)
  transmitter.start().then(() => { transmitter.file = null; transmitter.onProgress = null; }).catch((err) => {
    if (transmitter.aborted) return;
    transmitter.abort();
    transmitter.notifyProgress({
      streamId: transmitter.streamId,
      code: err.code,
      resetAt: err.resetAt,
      error: err.name === 'AbortError' ? 'The upload timed out. Select the video to try again.'
        : err instanceof TypeError ? 'Could not reach the upload server. Check your connection and try again.'
          : err.message || 'The upload failed. Select the video to try again.'
    });
  });

  return {
    streamId: transmitter.streamId,
    streamUrl: transmitter.streamUrl,

    fileName: transmitter.fileName,
    fileSize: transmitter.fileSize,
    mimeType: transmitter.mimeType,
    cancel: () => transmitter.abort()
  };
}

export function getRoomUpload(roomId, accountId) {
  if (!roomId || !accountId) return null;
  return [...activeTransmitters.values()].find(tx =>
    tx.roomId === roomId && tx.accountId === accountId && !tx.aborted && !tx.shared
  );
}

export function getActiveStream(streamId) {
  return activeTransmitters.get(streamId);
}

export function cancelActiveStream(streamId) {
  const tx = activeTransmitters.get(streamId);
  if (tx) {
    tx.abort();
  }
}
