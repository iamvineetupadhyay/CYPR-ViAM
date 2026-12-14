const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const crypto = require('crypto');

const authRoutes = require('./routes/authRoutes');
const searchRoutes = require('./routes/searchRoutes');
const aiRoutes = require('./routes/aiRoutes');
const streamRoutes = require('./routes/streamRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const adminRoutes = require('./routes/adminRoutes');
const friendsRoutes = require('./routes/friendsRoutes');
const { generalApiLimiter } = require('./middleware/rateLimiter');
const { socketAuthMiddleware } = require('./middleware/socketAuth');
const DBService = require('./services/dbService');
const r2Storage = require('./services/r2StorageService');
const { roomsDB } = require('./services/roomStore');

const registerRoomHandlers = require('./sockets/roomHandler');
const registerWebRTCHandlers = require('./sockets/webrtcHandler');
const registerMediaHandlers = require('./sockets/mediaHandler');
const registerChatHandlers = require('./sockets/chatHandler');

const app = express();

// Use one trusted proxy by default. Set TRUST_PROXY to match the deployment chain.
app.set('trust proxy', process.env.TRUST_PROXY || 1);

// Security Hardening: Helmet Headers & CSP
app.use(helmet({
  contentSecurityPolicy: false, // Disabled for flexible cross-origin media embedding
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}));

// CORS and Body Parsers
app.use((req, res, next) => cors(req.path.startsWith('/api/stream/') ? { origin: true, credentials: true } : {})(req, res, next));
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));

// Record real request and response bytes without storing message bodies, URLs, or raw IPs.
app.use((req, res, next) => {
  if (!req.path.startsWith('/api/')) return next();
  const incoming = Number(req.headers['content-length']) || 0;
  let outgoing = 0;
  let recorded = false;
  const write = res.write.bind(res);
  const end = res.end.bind(res);
  const byteLength = (chunk, encoding) => chunk == null ? 0 : (Buffer.isBuffer(chunk) || ArrayBuffer.isView(chunk) ? chunk.byteLength : chunk instanceof ArrayBuffer ? chunk.byteLength : Buffer.byteLength(String(chunk), typeof encoding === 'string' ? encoding : undefined));
  res.write = function (chunk, encoding, callback) { outgoing += byteLength(chunk, encoding); return write(chunk, encoding, callback); };
  res.end = function (chunk, encoding, callback) { outgoing += byteLength(chunk, encoding); return end(chunk, encoding, callback); };
  res.once('finish', () => {
    if (recorded) return;
    recorded = true;
    DBService.recordNetworkTraffic(incoming, outgoing);
    const group = req.originalUrl.split(/[/?]/)[2];
    const service = ['auth', 'search', 'ai', 'stream', 'payments', 'friends', 'webrtc', 'feedback'].includes(group) ? group : 'other';
    const country = process.env.TRUST_CLOUDFLARE_COUNTRY === 'true' && /^[A-Z]{2}$/.test(req.get('CF-IPCountry') || '') ? req.get('CF-IPCountry') : '';
    try {
      DBService.trackPlatform({ accountId: req.user?.id || res.locals.viewerId || '', ip: req.ip, country,
        service, requests: 1, incoming, outgoing });
    } catch (error) { console.warn('[Platform metrics]', error.code || error.name); }
  });
  next();
});

// High-Performance Video Chunk Streaming (Exempt from general 200 req/min rate limit)
app.use('/api/stream', streamRoutes);

// General Rate Limiter for standard API routes
app.use('/api/', generalApiLimiter);

// REST API Routes
app.use('/api/auth', authRoutes);
app.use('/api/search', searchRoutes);
app.use('/api/hdhub4u', searchRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/friends', friendsRoutes);
app.post('/api/feedback', require('./middleware/authMiddleware').authenticateToken, (req, res) => {
  const { rating, category } = req.body || {};
  if (!Number.isInteger(rating) || rating < 1 || rating > 5 || !['playback','rooms','ai','general'].includes(category)) {
    return res.status(400).json({ error: 'Choose a category and a rating from 1 to 5.' });
  }
  DBService.addPlatformFeedback(req.user.id, rating, category);
  res.sendStatus(201);
});

app.get('/api/analytics/public', (_req, res) => {
  const totals = DBService.getAdminAnalytics(90).totals;
  const activeRooms = Array.from(roomsDB.values()).filter((room) => room.users?.size > 0).length;
  const activeUsers = new Set(Array.from(roomsDB.values()).flatMap((room) => Array.from(room.users?.values() || []).map((user) => user.id).filter(Boolean))).size;
  res.setHeader('Cache-Control', 'no-store');
  res.json({ ...totals, activeRooms, activeUsers, updatedAt: new Date().toISOString() });
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    app: 'CYPR ViAM Signaling & Media Sync Server',
    architecture: 'Modular Security Engine v2.0',
    security: {
      rateLimiting: 'active',
      helmet: 'active',
      socketAuth: 'active',
      e2eePipelines: 'enforced'
    },
    storage: {
      provider: 'cloudflare-r2',
      ...r2Storage.status()
    },
    time: new Date().toISOString()
  });
});

// Dynamic WebRTC ICE / STUN / TURN Server Relay Endpoint
let cachedMeteredIce = null;
let lastMeteredFetch = 0;

app.get('/api/webrtc/ice-servers', async (req, res) => {
  try {
    const meteredApiKey = process.env.METERED_API_KEY;
    const meteredAppName = process.env.METERED_APP_NAME;

    // 1. Dynamic Metered TURN Relay (If configured in server/.env)
    if (meteredAppName && (meteredApiKey || process.env.METERED_SECRET_KEY)) {
      const now = Date.now();
      if (cachedMeteredIce && (now - lastMeteredFetch < 15 * 60 * 1000)) {
        return res.json({ iceServers: cachedMeteredIce, source: 'metered-cached' });
      }

      let activeApiKey = meteredApiKey;
      if (!activeApiKey && process.env.METERED_SECRET_KEY) {
        try {
          const createRes = await fetch(`https://${meteredAppName}.metered.live/api/v1/turn/credential?secretKey=${process.env.METERED_SECRET_KEY}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ label: 'cypr-viam-client' }),
            signal: AbortSignal.timeout(3500)
          });
          const cred = await createRes.json();
          if (cred && cred.apiKey) {
            activeApiKey = cred.apiKey;
          }
        } catch (e) {}
      }

      if (activeApiKey) {
        try {
          const meteredRes = await fetch(`https://${meteredAppName}.metered.live/api/v1/turn/credentials?apiKey=${activeApiKey}`, {
            signal: AbortSignal.timeout(3500)
          });
          const data = await meteredRes.json();
          if (Array.isArray(data) && data.length > 0) {
            cachedMeteredIce = data;
            lastMeteredFetch = now;
            console.log(`📡 [WebRTC TURN] Successfully loaded ${data.length} dynamic TURN relay servers from Metered (${meteredAppName})`);
            return res.json({ iceServers: data, source: 'metered' });
          }
        } catch (err) {
          console.warn('⚠️ [WebRTC TURN] Metered fetch note:', err.message);
        }
      }
    }

    // 2. Short-lived coturn REST credentials (TURN shared secret stays on the server)
    const customTurnUrl = process.env.TURN_URL;
    const customServers = [];
    if (customTurnUrl && process.env.TURN_SHARED_SECRET) {
      const expiresAt = Math.floor(Date.now() / 1000) + 60 * 60;
      const username = `${expiresAt}:cypr-viam`;
      const credential = crypto.createHmac('sha1', process.env.TURN_SHARED_SECRET).update(username).digest('base64');
      customServers.push({
        urls: customTurnUrl.includes(',') ? customTurnUrl.split(',').map(u => u.trim()) : customTurnUrl.trim(),
        username,
        credential
      });
    }

    // 3. Fallback to Global Anycast STUN servers
    const defaultStun = [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
      { urls: 'stun:stun3.l.google.com:19302' },
      { urls: 'stun:stun4.l.google.com:19302' },
      { urls: 'stun:stun.cloudflare.com:3478' },
      { urls: 'stun:global.stun.twilio.com:3478' },
      { urls: 'stun:stun.services.mozilla.com' },
      { urls: 'stun:stun.nextcloud.com:443' }
    ];

    res.json({
      iceServers: [...customServers, ...defaultStun],
      source: customServers.length > 0 ? 'custom-turn' : 'stun-default',
      expiresAt: customServers.length > 0 ? Math.floor(Date.now() / 1000) + 60 * 60 : null
    });
  } catch (err) {
    console.error('❌ [WebRTC ICE Error]', err);
    res.status(500).json({ error: 'Failed to retrieve ICE servers' });
  }
});

// Serve frontend build static files in Production / Docker container
const fs = require('fs');

const publicPath = path.join(__dirname, 'public');
const localDistPath = path.join(__dirname, '../client/dist');

if (fs.existsSync(publicPath)) {
  app.use(express.static(publicPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) return next();
    res.sendFile(path.join(publicPath, 'index.html'));
  });
} else if (fs.existsSync(localDistPath)) {
  app.use(express.static(localDistPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) return next();
    res.sendFile(path.join(localDistPath, 'index.html'));
  });
}

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  },
  maxHttpBufferSize: 2.5e7 // 25MB limit for attachments, images & media
});
app.set('io', io);

const rateLimitCleanup = setInterval(() => { DBService.pruneExpiredRateLimits(); DBService.pruneExpiredMessages(); }, 60 * 60 * 1000);
rateLimitCleanup.unref();

// Socket Authentication Middleware
io.use(socketAuthMiddleware);

io.on('connection', (socket) => {
  const accountId = socket.data.jwtUser?.id;
  if (accountId) {
    const started = Date.now();
    socket.once('disconnect', () => {
      try { DBService.trackPlatform({ accountId, service: 'session', sessionSeconds: Math.floor((Date.now() - started) / 1000) }); }
      catch (error) { console.warn('[Platform session metrics]', error.code || error.name); }
    });
  }
  console.log(`⚡ [Socket Connected] ID: ${socket.id} (Auth: ${socket.data?.isAuthenticated ? socket.data.jwtUser?.email : 'Guest'})`);

  const state = {
    currentRoom: null,
    currentUser: socket.data?.jwtUser ? {
      name: socket.data.jwtUser.name,
      email: socket.data.jwtUser.email,
      id: socket.data.jwtUser.id,
      handle: socket.data.jwtUser.handle
    } : null
  };

  registerRoomHandlers(io, socket, state);
  registerWebRTCHandlers(io, socket, state);
  registerMediaHandlers(io, socket, state);
  registerChatHandlers(io, socket, state);
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`✨ [CYPR ViAM Modular Server] Listening on http://localhost:${PORT}`);
  const storage = r2Storage.status();
  console.log(storage.configured
    ? `☁️ [${storage.provider}] Connected and ready for uploads.`
    : `☁️ [${storage.provider}] Not configured. Add server/.env values: ${storage.missing.join(', ')}`);
});
