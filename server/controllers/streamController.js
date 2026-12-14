const fs = require('fs');
const path = require('path');
const StreamManager = require('../services/streamManager');
const DBService = require('../services/dbService');
const { generateStreamAccessToken, verifyStreamAccessToken } = require('../utils/crypto');
const r2Storage = require('../services/r2StorageService');
const { RoomStore } = require('../services/roomStore');
const dns = require('dns').promises;
const net = require('net');

function isPrivateAddress(address) {
  const family = net.isIP(address);
  if (family === 4) {
    const [a, b, c] = address.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && (b === 168 || (b === 0 && c === 0) || (b === 0 && c === 2))) || (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) || (a === 203 && b === 0 && c === 113) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  if (family === 6) {
    const ip = address.toLowerCase();
    if (ip.startsWith('::ffff:')) return isPrivateAddress(ip.slice(7));
    return ip === '::' || ip === '::1' || ip.startsWith('fc') || ip.startsWith('fd') || ip.startsWith('fe8') || ip.startsWith('fe9') || ip.startsWith('fea') || ip.startsWith('feb');
  }
  return true;
}

async function validatePublicStreamUrl(input) {
  let parsed;
  try { parsed = new URL(input); } catch (err) { throw new Error('Invalid stream URL.'); }
  if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) throw new Error('Only public HTTP and HTTPS video links are supported.');
  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (hostname === 'localhost' || hostname.endsWith('.localhost') || hostname.endsWith('.local') || hostname.endsWith('.internal')) throw new Error('Private network addresses cannot be streamed.');
  if (net.isIP(hostname)) {
    if (isPrivateAddress(hostname)) throw new Error('Private network addresses cannot be streamed.');
    return parsed;
  }
  const addresses = await dns.lookup(hostname, { all: true, verbatim: true });
  if (!addresses.length || addresses.some(({ address }) => isPrivateAddress(address))) throw new Error('Private network addresses cannot be streamed.');
  return parsed;
}

/**
 * Controller handling local-to-network high-speed video chunking & RFC 7233 range streaming
 */
class StreamController {
  static canWatch(stream, accountId) {
    return stream && RoomStore.getRoom(stream.roomId)?.users &&
      [...RoomStore.getRoom(stream.roomId).users.values()].some(user => user.id === accountId);
  }

  static grantVideoAccess(req, res) {
    const { streamId } = req.params;
    const stream = StreamManager.getStream(streamId);
    if (!StreamController.canWatch(stream, req.user.id)) return res.sendStatus(403);
    res.cookie('cypr_video_session', generateStreamAccessToken(streamId, stream.roomId, req.user), {
      httpOnly: true, sameSite: 'strict', secure: req.secure,
      path: '/api/stream/video/' + streamId, maxAge: 5 * 3600000
    });
    res.set('Cache-Control', 'no-store').json({ expiresAt: StreamManager.expiry(stream) });
  }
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

      const email = req.user?.email;
      if (!email) return res.status(401).json({ error: 'Sign in to upload a movie.' });
      const maxSize = Math.max(1, Number(process.env.MAX_STREAM_SIZE_BYTES) || 5 * 1024 * 1024 * 1024);
      if (!/^(video|audio)\/[a-z0-9.+-]+$|^application\/octet-stream$/i.test(mimeType)) return res.status(415).json({ error: 'Use a supported video or audio file.' });
      const chunkSize = Math.max(64 * 1024, Number(process.env.STREAM_CHUNK_SIZE_BYTES) || 4 * 1024 * 1024);
      if (!/^[a-zA-Z0-9_-]{8,160}$/.test(String(streamId)) || !/^[a-zA-Z0-9_-]{1,80}$/.test(String(roomId))) return res.status(400).json({ error: 'Invalid stream or room identifier.' });
      if (!Number.isSafeInteger(fileSize) || fileSize < 1 || fileSize > maxSize || !Number.isSafeInteger(startByte) || startByte < 0 || startByte + chunkBuffer.length > fileSize) return res.status(413).json({ error: 'The upload size or chunk range is invalid.' });
      const expectedChunks = Math.ceil(fileSize / chunkSize);
      const expectedStart = chunkIndex * chunkSize;
      const expectedLength = Math.min(chunkSize, fileSize - expectedStart);
      if (!Number.isSafeInteger(chunkIndex) || !Number.isSafeInteger(totalChunks) || chunkIndex < 0 || totalChunks !== expectedChunks || chunkIndex >= totalChunks || startByte !== expectedStart || chunkBuffer.length !== expectedLength) return res.status(400).json({ error: 'Invalid upload chunk details.' });
      const room = RoomStore.getRoom(roomId);
      const isMember = room?.users && Array.from(room.users.values()).some((member) => String(member.id || '').toLowerCase() === String(req.user.id || '').toLowerCase());
      if (!isMember) return res.status(403).json({ error: 'Join this room before uploading a video.' });
      const existing = StreamManager.getStream(streamId);
      if (existing?.ownerEmail && existing.ownerEmail !== email) return res.status(403).json({ error: 'This stream belongs to another account.' });
      if (existing && (!existing.chunksReceived || existing.roomId !== roomId.toLowerCase() || existing.fileSize !== fileSize ||
          existing.fileName !== fileName || existing.mimeType !== mimeType || existing.totalChunks !== totalChunks)) {
        return res.status(409).json({ error: 'This upload ID cannot be used for a different file.' });
      }
      if (!existing && chunkIndex === 0) {
        const reserved = DBService.reserveUploadQuota(email, streamId);
        const quota = DBService.getUserQuota(email);
        if (!reserved) {
          if (quota.isExhausted) {
            return res.status(429).json({ code: 'UPLOAD_QUOTA_EXHAUSTED', error: 'Your video upload allowance is used up.', quota });
          }
          return res.status(409).json({ error: 'This upload could not be started. Select the video again to retry.' });
        }
      } else if (!existing || !DBService.hasUploadQuotaReservation(email, streamId)) {
        return res.status(403).json({ error: 'Start the upload with its first chunk.' });
      }
      const result = StreamManager.writeChunk({
        streamId,
        roomId,
        startByte,
        chunkBuffer,
        chunkIndex,
        totalChunks,
        fileSize,
        fileName,
        mimeType,
        ownerEmail: email
      });

      return res.json({
        success: true,
        streamId: result.streamId,
        ready: result.ready,
        percent: result.percent,
        receivedBytes: result.receivedBytes,
        fileSize: result.fileSize,
        quota: DBService.getUserQuota(email),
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
      const token = /(?:^|;\s*)cypr_video_session=([^;]+)/.exec(req.headers.cookie || '')?.[1];
      const viewer = verifyStreamAccessToken(token, streamId);
      const account = viewer?.accountEmail && DBService.getUserByEmail(viewer.accountEmail);
      if (!account || account.id !== viewer.accountId || String(account.status || 'ACTIVE').toUpperCase() !== 'ACTIVE' ||
          account.sessionVersion !== viewer.accountSession || !StreamController.canWatch(stream, account.id)) return res.sendStatus(403);

      res.locals.viewerId = account.id;
      if (stream && (!stream.filePath || !fs.existsSync(stream.filePath)) && r2Storage.isConfigured()) {
        const remote = await r2Storage.getStream(streamId, stream.fileName, req.headers.range);
        if (!remote) return res.status(404).json({ error: 'Stream not found or expired' });
        res.status(remote.$metadata?.httpStatusCode || 200);
        res.setHeader('Content-Type', stream.mimeType || remote.ContentType || 'application/octet-stream');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Accept-Ranges', 'bytes');
        res.setHeader('Cache-Control', 'private, no-store');
        if (remote.ContentLength !== undefined) res.setHeader('Content-Length', remote.ContentLength);
        if (remote.ContentRange) res.setHeader('Content-Range', remote.ContentRange);
        StreamManager.endResponseAtExpiry(stream, remote.Body, res);
        let sentBytes = 0;
        remote.Body.on('data', (chunk) => { sentBytes += chunk.length; });
        res.once('finish', () => { if (sentBytes) DBService.recordAnalytics('streamed_bytes', sentBytes); });
        remote.Body.pipe(res);
        return;
      }

      if (!stream || !stream.filePath || !fs.existsSync(stream.filePath)) {
        return res.status(404).json({ error: 'Stream not found or expired' });
      }

      const stat = fs.statSync(stream.filePath);
      const totalSize = stream.fileSize || stat.size;

      // Mark playback active (cancels 30m idle trap, starts 5-hour co-watching clock)

      // Ensure we have at least some data written
      if (stat.size === 0 && totalSize === 0) {
        return res.status(503).json({ error: 'Stream buffer initializing...' });
      }

      const range = req.headers.range;
      const mimeType = stream.mimeType || 'video/mp4';
      const trackDeliveredBytes = (fileStream) => {
        StreamManager.endResponseAtExpiry(stream, fileStream, res);
        let delivered = 0;
        fileStream.on('data', (chunk) => { delivered += chunk.length; });
        res.on('finish', () => { if (delivered > 0) DBService.recordAnalytics('streamed_bytes', delivered); });
      };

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
        trackDeliveredBytes(fileStream);

        res.writeHead(206, {
          'Content-Range': `bytes ${start}-${end}/${totalSize}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': chunkSize,
          'Content-Type': mimeType,
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Access-Control-Allow-Origin': '*',
          'X-Content-Type-Options': 'nosniff'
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
          'Access-Control-Allow-Origin': '*',
          'X-Content-Type-Options': 'nosniff'
        });

        const fileStream = fs.createReadStream(stream.filePath);
        trackDeliveredBytes(fileStream);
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
   * POST /api/stream/speed-test
   * Micro-latency upload bandwidth measurement endpoint.
   * Receives a 500KB test buffer, calculates throughput and round-trip time.
   */
  static async speedTest(req, res) {
    try {
      const buffer = req.body;
      const sizeBytes = buffer ? (Buffer.isBuffer(buffer) ? buffer.length : Buffer.byteLength(String(buffer))) : 0;
      return res.json({
        success: true,
        bytesReceived: sizeBytes,
        serverTime: Date.now()
      });
    } catch (err) {
      console.error('[StreamController speedTest Error]', err);
      return res.status(500).json({ error: 'Speed test failed' });
    }
  }

  /**
   * GET /api/stream/status/:streamId
   * Returns current buffer percentage and stream status with 5-hour lifecycle countdown.
   */
  static async getStreamStatus(req, res) {
    try {
      const { streamId } = req.params;
      const stream = StreamManager.getStream(streamId);
      if (!StreamController.canWatch(stream, req.user.id)) return res.sendStatus(403);

      if (!stream) {
        return res.status(404).json({ error: 'Stream not found or expired' });
      }

      const now = Date.now();
      let timeRemainingMs = null;
      if (stream.status === 'IDLE_UNWATCHED') {
        timeRemainingMs = Math.max(0, stream.idleExpiresAt - now);
      } else if (stream.status === 'PLAYING' && stream.watchExpiresAt) {
        timeRemainingMs = Math.max(0, stream.watchExpiresAt - now);
      }

      return res.json({
        streamId: stream.streamId,
        ready: stream.ready,
        status: stream.status,
        percent: stream.fileSize > 0 ? Math.min(100, Math.round((stream.receivedBytes / stream.fileSize) * 100)) : 100,
        receivedBytes: stream.receivedBytes,
        fileSize: stream.fileSize,
        fileName: stream.fileName,
        mimeType: stream.mimeType,
        idleExpiresAt: stream.idleExpiresAt,
        watchExpiresAt: stream.watchExpiresAt,
        firstPlayedAt: stream.firstPlayedAt,
        timeRemainingMs
      });
    } catch (err) {
      console.error('[StreamController getStreamStatus Error]', err);
      return res.status(500).json({ error: 'Failed to retrieve stream status' });
    }
  }

  /**
   * GET /api/stream/quota
   * Returns weekly movie upload credit and tier status
   */
  static async getQuota(req, res) {
    try {
      const email = req.user?.email || '';
      if (!email) return res.status(401).json({ error: 'Sign in to view your upload quota.' });
      const quota = DBService.getUserQuota(email);
      res.set('Cache-Control', 'no-store');
      return res.json({ ...quota, ownedRooms: RoomStore.countOwnedRooms(req.user.id), roomLimit: quota.tier === 'FREE' ? 2 : null,
        history: req.query.history === '1' ? DBService.getUsageHistory(req.user.id) : undefined });
    } catch (err) {
      console.error('[StreamController getQuota Error]', err);
      return res.status(500).json({ error: 'Failed to retrieve upload quota' });
    }
  }

  /**
   * POST /api/stream/consume-quota
   * Decrements user's available upload credits when a new stream is started
   */
  static async consumeQuota(req, res) {
    try {
      const email = req.user?.email || '';
      if (!email) return res.status(401).json({ error: 'Sign in to use your upload quota.' });
      const success = DBService.consumeUploadQuota(email);
      const quota = DBService.getUserQuota(email);
      return res.status(success ? 200 : 429).json({ success, quota });
    } catch (err) {
      console.error('[StreamController consumeQuota Error]', err);
      return res.status(500).json({ error: 'Failed to update upload quota' });
    }
  }

  /**
   * GET /api/stream/proxy?url=...
   * High-Performance CORS & Format Streaming Proxy
   * Allows Native Player to stream external HLS segments, encoded video streams, and MP4 files
   * bypassing cross-origin restrictions, custom referers, and codec roadblocks.
   */
  static async proxyStream(req, res) {
    const rawUrl = req.query.url;
    if (!rawUrl) return res.status(400).json({ error: 'Missing url parameter' });

    try {
      let targetUrl = decodeURIComponent(rawUrl);
      if (targetUrl.startsWith('base64:')) {
        targetUrl = Buffer.from(targetUrl.slice(7), 'base64').toString('utf8');
      }

      let target = await validatePublicStreamUrl(targetUrl);
      const headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
        'Accept': '*/*'
      };

      if (req.headers.range) {
        headers['Range'] = req.headers.range;
      }

      let response;
      for (let redirectCount = 0; redirectCount <= 3; redirectCount++) {
        headers.Referer = `${target.origin}/`;
        headers.Origin = target.origin;
        response = await fetch(target, { headers, redirect: 'manual', signal: AbortSignal.timeout(15000) });
        if (![301, 302, 303, 307, 308].includes(response.status)) break;
        const location = response.headers.get('location');
        if (!location || redirectCount === 3) return res.status(502).json({ error: 'The stream redirected too many times.' });
        target = await validatePublicStreamUrl(new URL(location, target).toString());
      }

      if (!response.ok && response.status !== 206) {
        return res.status(response.status).json({
          error: `Upstream server returned ${response.status}`,
          status: response.status
        });
      }

      // Forward headers
      const forwardHeaders = ['content-type', 'content-length', 'content-range', 'accept-ranges', 'cache-control'];
      for (const h of forwardHeaders) {
        const val = response.headers.get(h);
        if (val) res.setHeader(h, val);
      }

      const currentCt = res.getHeader('content-type') || '';
      if (!currentCt || currentCt.includes('application/octet-stream')) {
        if (targetUrl.includes('.m3u8')) res.setHeader('content-type', 'application/vnd.apple.mpegurl');
        else if (targetUrl.includes('.mp4')) res.setHeader('content-type', 'video/mp4');
        else if (targetUrl.includes('.webm')) res.setHeader('content-type', 'video/webm');
      }

      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Headers', '*');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.status(response.status);

      const reader = response.body.getReader();
      let proxiedBytes = 0;
      res.once('finish', () => { if (proxiedBytes) DBService.recordAnalytics('streamed_bytes', proxiedBytes); });
      const pump = async () => {
        try {
          const { done, value } = await reader.read();
          if (done) { res.end(); return; }
          proxiedBytes += value.byteLength;
          res.write(value);
          return pump();
        } catch (err) {
          res.end();
        }
      };

      req.on('close', () => {
        try { reader.cancel(); } catch (e) {}
      });

      await pump();
    } catch (err) {
      if (!res.headersSent) {
        res.status(502).json({ error: 'Stream proxy error', message: err.message });
      }
    }
  }
}

module.exports = StreamController;
