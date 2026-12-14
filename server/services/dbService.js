const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const dataDir = process.env.CYPR_DATA_DIR || path.join(__dirname, '../data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'cypr.db');
const remoteUrl = process.env.TURSO_DATABASE_URL?.trim();
const remoteToken = process.env.TURSO_AUTH_TOKEN?.trim();
if (Boolean(remoteUrl) !== Boolean(remoteToken)) throw new Error('Set both TURSO_DATABASE_URL and TURSO_AUTH_TOKEN.');
const db = remoteUrl ? new (require('libsql'))(remoteUrl, { authToken: remoteToken }) : new Database(dbPath);

// Enable WAL mode for high concurrency
if (!remoteUrl) db.pragma('journal_mode = WAL');

// Initialize database schemas
function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      settingsJson TEXT NOT NULL DEFAULT '{}',
      gender TEXT,
      phone TEXT,
      dob TEXT,
      favoriteGenre TEXT,
      bio TEXT,
      avatar TEXT,
      preferredQuality TEXT DEFAULT '1080p',
      preferredLanguage TEXT DEFAULT 'en',
      subtitlesEnabled INTEGER DEFAULT 1,
      autoPlayNext INTEGER DEFAULT 1,
      theme TEXT DEFAULT 'dark',
      createdAt TEXT,
      updatedAt TEXT
    );

    CREATE TABLE IF NOT EXISTS otps (
      email TEXT PRIMARY KEY,
      otp TEXT NOT NULL,
      expiresAt INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS watch_history (
      id TEXT PRIMARY KEY,
      userEmail TEXT NOT NULL,
      roomId TEXT,
      movieTitle TEXT NOT NULL,
      moviePoster TEXT,
      sourceType TEXT,
      url TEXT,
      watchedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS room_reservations (roomId TEXT PRIMARY KEY, metadata TEXT NOT NULL, expiresAt INTEGER);
    CREATE TABLE IF NOT EXISTS room_history (
      id TEXT PRIMARY KEY,
      userEmail TEXT NOT NULL,
      roomId TEXT NOT NULL,
      isHost INTEGER NOT NULL,
      joinedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS room_messages (
      id TEXT PRIMARY KEY,
      roomId TEXT NOT NULL,
      senderId TEXT,
      senderName TEXT NOT NULL,
      recipientSocketId TEXT,
      recipientName TEXT,
      target TEXT DEFAULT 'group',
      chatId TEXT DEFAULT 'group',
      type TEXT DEFAULT 'text',
      text TEXT,
      content TEXT,
      isAI INTEGER DEFAULT 0,
      avatar TEXT,
      timestamp INTEGER NOT NULL,
      data TEXT
    );

    CREATE TABLE IF NOT EXISTS user_activities (
      id TEXT PRIMARY KEY,
      userEmail TEXT,
      userName TEXT,
      roomId TEXT,
      activityType TEXT NOT NULL,
      detail TEXT NOT NULL,
      timestamp INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      userEmail TEXT NOT NULL,
      userName TEXT,
      planId TEXT NOT NULL,
      planName TEXT NOT NULL,
      tier TEXT NOT NULL,
      amount REAL NOT NULL,
      upiId TEXT NOT NULL,
      utrNumber TEXT NOT NULL UNIQUE,
      status TEXT DEFAULT 'PENDING',
      deviceFingerprint TEXT,
      submittedAt INTEGER NOT NULL,
      reviewedAt INTEGER,
      reviewedBy TEXT,
      notes TEXT
    );

    CREATE TABLE IF NOT EXISTS daily_ai_usage (
      userId TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      day INTEGER NOT NULL,
      used INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS ai_credit_usage (
      userId TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      resetAt INTEGER NOT NULL,
      used INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS ai_message_balance (
      userId TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      dailyUsed INTEGER NOT NULL, dailyReset INTEGER NOT NULL,
      weeklyUsed INTEGER NOT NULL, weeklyReset INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS upload_quota_reservations (
      userEmail TEXT NOT NULL,
      streamId TEXT NOT NULL,
      reservedAt INTEGER NOT NULL,
      PRIMARY KEY (userEmail, streamId)
    );

    CREATE TABLE IF NOT EXISTS analytics_daily (
      metric TEXT NOT NULL,
      day TEXT NOT NULL,
      value INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (metric, day)
    );

    CREATE TABLE IF NOT EXISTS shared_posts (
      id TEXT PRIMARY KEY, author TEXT NOT NULL, recipient TEXT NOT NULL, body TEXT NOT NULL,
      createdAt INTEGER NOT NULL, viewedAt INTEGER
    );
    CREATE INDEX IF NOT EXISTS post_inbox ON shared_posts(recipient, createdAt DESC);
    CREATE TABLE IF NOT EXISTS system_event_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      createdAt INTEGER NOT NULL,
      level TEXT NOT NULL,
      category TEXT NOT NULL,
      action TEXT NOT NULL,
      actorId TEXT,
      targetId TEXT,
      details TEXT
    );
    CREATE INDEX IF NOT EXISTS user_event_time ON system_event_logs(actorId, createdAt DESC);
    CREATE INDEX IF NOT EXISTS idx_system_event_logs_created ON system_event_logs(createdAt DESC);
    CREATE TABLE IF NOT EXISTS platform_service_daily (
      day TEXT, accountId TEXT, ipId TEXT, country TEXT, service TEXT,
      requests INTEGER NOT NULL DEFAULT 0, incoming INTEGER NOT NULL DEFAULT 0, outgoing INTEGER NOT NULL DEFAULT 0,
      sessionSeconds INTEGER NOT NULL DEFAULT 0, watchSeconds INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY(day, accountId, ipId, country, service)
    );
    CREATE TABLE IF NOT EXISTS platform_feedback (
      id INTEGER PRIMARY KEY, accountId TEXT NOT NULL, rating INTEGER NOT NULL, category TEXT NOT NULL, createdAt INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS network_traffic_daily (
      day TEXT PRIMARY KEY,
      incomingBytes INTEGER NOT NULL DEFAULT 0,
      outgoingBytes INTEGER NOT NULL DEFAULT 0,
      requests INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS api_rate_limits (
      key TEXT PRIMARY KEY,
      totalHits INTEGER NOT NULL,
      resetTime INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS friend_follows (
      followerId TEXT NOT NULL,
      followingId TEXT NOT NULL,
      createdAt INTEGER NOT NULL,
      PRIMARY KEY (followerId, followingId)
    );

    CREATE TABLE IF NOT EXISTS user_posts (
      id TEXT PRIMARY KEY,
      userId TEXT NOT NULL,
      text TEXT NOT NULL,
      movieTag TEXT,
      likesJson TEXT NOT NULL DEFAULT '[]',
      createdAt INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_user_posts_user ON user_posts(userId, createdAt DESC);
    CREATE TABLE IF NOT EXISTS video_usage (
      streamId TEXT PRIMARY KEY, ownerEmail TEXT NOT NULL, fileName TEXT NOT NULL,
      uploadedBytes INTEGER NOT NULL, uploadedAt INTEGER NOT NULL,
      watchMs INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS stored_streams (
      streamId TEXT PRIMARY KEY,
      roomId TEXT NOT NULL,
      fileName TEXT NOT NULL,
      mimeType TEXT NOT NULL,
      fileSize INTEGER NOT NULL,
      createdAt INTEGER NOT NULL,
      expiresAt INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_room_messages_roomId ON room_messages(roomId);
    CREATE INDEX IF NOT EXISTS idx_user_activities_user ON user_activities(userEmail, userName);
    CREATE INDEX IF NOT EXISTS idx_payments_utr ON payments(utrNumber);
    CREATE INDEX IF NOT EXISTS idx_payments_userEmail ON payments(userEmail);
    CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);
  `);

  // Migrate existing tables if columns are missing
  try {
    const columns = db.pragma('table_info(users)').map(c => c.name);
    if (!columns.includes('preferredQuality')) db.exec("ALTER TABLE users ADD COLUMN preferredQuality TEXT DEFAULT '1080p'");
    if (!columns.includes('preferredLanguage')) db.exec("ALTER TABLE users ADD COLUMN preferredLanguage TEXT DEFAULT 'en'");
    if (!columns.includes('subtitlesEnabled')) db.exec("ALTER TABLE users ADD COLUMN subtitlesEnabled INTEGER DEFAULT 1");
    if (!columns.includes('autoPlayNext')) db.exec("ALTER TABLE users ADD COLUMN autoPlayNext INTEGER DEFAULT 1");
    if (!columns.includes('sessionVersion')) db.exec('ALTER TABLE users ADD COLUMN sessionVersion INTEGER NOT NULL DEFAULT 0');
    if (!columns.includes('theme')) db.exec("ALTER TABLE users ADD COLUMN theme TEXT DEFAULT 'dark'");
    if (!columns.includes('deviceId')) db.exec("ALTER TABLE users ADD COLUMN deviceId TEXT");
    if (!columns.includes('signupIp')) db.exec("ALTER TABLE users ADD COLUMN signupIp TEXT");
    if (!columns.includes('tier')) db.exec("ALTER TABLE users ADD COLUMN tier TEXT DEFAULT 'FREE'");
    if (!columns.includes('weeklyUploadsUsed')) db.exec("ALTER TABLE users ADD COLUMN weeklyUploadsUsed INTEGER DEFAULT 0");
    if (!columns.includes('quotaResetAt')) db.exec("ALTER TABLE users ADD COLUMN quotaResetAt INTEGER");
    if (!columns.includes('quotaPlan')) {
      db.exec('ALTER TABLE users ADD COLUMN quotaPlan TEXT');
      db.exec(`UPDATE users SET quotaPlan='night_owl_pass',
        quotaResetAt=MIN(quotaResetAt,(SELECT MAX(reviewedAt)+86400000 FROM payments WHERE userEmail=users.email AND status='APPROVED'))
        WHERE tier='PRO' AND (SELECT planId FROM payments WHERE userEmail=users.email AND status='APPROVED' ORDER BY reviewedAt DESC LIMIT 1)='night_owl_pass'`);
    }
    if (!columns.includes('status')) db.exec("ALTER TABLE users ADD COLUMN status TEXT DEFAULT 'ACTIVE'");
    if (!columns.includes('handle')) db.exec('ALTER TABLE users ADD COLUMN handle TEXT');
    if (!columns.includes('discoverable')) db.exec('ALTER TABLE users ADD COLUMN discoverable INTEGER NOT NULL DEFAULT 0');
    if (!columns.includes('settingsJson')) db.exec("ALTER TABLE users ADD COLUMN settingsJson TEXT NOT NULL DEFAULT '{}'");
    const storedColumns = db.pragma('table_info(stored_streams)').map((column) => column.name);
    if (!storedColumns.includes('expiresAt')) db.exec('ALTER TABLE stored_streams ADD COLUMN expiresAt INTEGER NOT NULL DEFAULT 0');
    db.exec('UPDATE stored_streams SET expiresAt = createdAt + 1800000 WHERE expiresAt = 0');
    db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_handle ON users(handle COLLATE NOCASE) WHERE handle IS NOT NULL');
  } catch (err) {
    if (remoteUrl) throw err;
    console.warn('[DB Migration Warning]', err.message);
  }

  console.log(remoteUrl ? '[Database] Turso schema ready' : `[Database] SQLite schema ready at ${dbPath}`);
}

initDatabase();

// --- Database Operations ---

class DBService {
  static saveRoomReservation(room) {
    const keys = ['roomId','requestId','chatEnabled','avEnabled','createdAt','name','startsAt','inviteeId','inviteExpiresAt','photo','originalHostUserId','originalHostEmail','originalHostName','requiresApproval','hostOnlyControl','emptyPolicy','maxCapacity','passcodeHash','reserved'];
    const metadata = Object.fromEntries(keys.map(key => [key, room[key]]));
    db.prepare('INSERT INTO room_reservations VALUES (?,?,?)').run(room.roomId, JSON.stringify(metadata), room.inviteExpiresAt);
  }

  static getRoomReservation(roomId) {
    const row = db.prepare('SELECT metadata FROM room_reservations WHERE roomId=? AND (expiresAt IS NULL OR expiresAt>?)').get(roomId, Date.now());
    return row && JSON.parse(row.metadata);
  }

  static findRoomRequest(accountId, requestId) {
    const row = db.prepare(`SELECT metadata FROM room_reservations
      WHERE json_extract(metadata,'$.originalHostUserId')=? AND json_extract(metadata,'$.requestId')=?`)
      .get(accountId, requestId);
    return row && JSON.parse(row.metadata);
  }

  static getOwnedReservations(accountId) {
    return db.prepare(`SELECT metadata FROM room_reservations
      WHERE json_extract(metadata,'$.originalHostUserId')=? AND (expiresAt IS NULL OR expiresAt>?)`)
      .all(accountId, Date.now()).map(row => JSON.parse(row.metadata));
  }

  static countRoomReservations(accountId, liveIds) {
    return db.prepare(`SELECT COUNT(*) AS total FROM room_reservations WHERE json_extract(metadata,'$.originalHostUserId')=?
      AND (expiresAt IS NULL OR expiresAt>?) AND roomId NOT IN (SELECT value FROM json_each(?))`).get(accountId, Date.now(), JSON.stringify(liveIds)).total;
  }

  static deleteRoomReservation(roomId) {
    db.prepare('DELETE FROM room_reservations WHERE roomId=?').run(roomId);
  }
  static getStoredVideoBytes() {
    return db.prepare('SELECT COALESCE(SUM(fileSize),0) AS bytes FROM stored_streams').get().bytes;
  }

  static getAiChatTotals() {
    const today = new Date().toISOString().slice(0, 10);
    const week = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10);
    return db.prepare(`SELECT COALESCE(SUM(CASE WHEN day=? THEN requests ELSE 0 END),0) AS today,
      COALESCE(SUM(requests),0) AS week FROM platform_service_daily WHERE service='ai-chat' AND day>=?`).get(today, week);
  }
  static getAccountEmail(accountId) {
    return typeof accountId === 'string' ? db.prepare('SELECT email FROM users WHERE id=?').get(accountId)?.email : null;
  }
  static trackPlatform({ accountId = '', ip = '', country = '', service, requests = 0, incoming = 0, outgoing = 0, sessionSeconds = 0, watchSeconds = 0 }) {
    const ipId = ip ? this.hashSignupIp(ip) : '';
    db.prepare(`INSERT INTO platform_service_daily VALUES (?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(day,accountId,ipId,country,service) DO UPDATE SET
      requests=requests+excluded.requests,incoming=incoming+excluded.incoming,outgoing=outgoing+excluded.outgoing,
      sessionSeconds=sessionSeconds+excluded.sessionSeconds,watchSeconds=watchSeconds+excluded.watchSeconds`)
      .run(new Date().toISOString().slice(0,10), accountId, ipId, country, service, requests, incoming, outgoing, sessionSeconds, watchSeconds);
  }

  static platformAnalytics() {
    const since = new Date(Date.now() - 29 * 86400000).toISOString().slice(0,10);
    return {
      totals: db.prepare('SELECT SUM(sessionSeconds) AS sessionSeconds,SUM(watchSeconds) AS watchSeconds,SUM(requests) AS requests,COUNT(DISTINCT NULLIF(accountId,\'\')) AS activeAccounts FROM platform_service_daily WHERE day>=?').get(since),
      services: db.prepare(`SELECT accountId,ipId,country,service,SUM(requests) AS requests,SUM(incoming) AS incoming,SUM(outgoing) AS outgoing
        FROM platform_service_daily WHERE day>=? AND requests>0 GROUP BY accountId,ipId,country,service ORDER BY requests DESC LIMIT 200`).all(since),
      countries: db.prepare(`SELECT country,COUNT(DISTINCT accountId) AS accounts FROM platform_service_daily
        WHERE day>=? AND country<>'' AND accountId<>'' GROUP BY country ORDER BY accounts DESC`).all(since),
      lifecycle: db.prepare(`SELECT action,COUNT(*) AS total FROM system_event_logs WHERE category='auth'
        AND action IN ('account_created','account_deleted') AND createdAt>=? GROUP BY action`).all(Date.parse(since)),
      feedback: db.prepare('SELECT accountId,rating,category,createdAt FROM platform_feedback ORDER BY id DESC LIMIT 100').all()
    };
  }

  static addPlatformFeedback(accountId, rating, category) {
    db.prepare('INSERT INTO platform_feedback(accountId,rating,category,createdAt) VALUES (?,?,?,?)').run(accountId,rating,category,Date.now());
  }
  static saveVideoUsage(stream, uploadedAt) {
    db.prepare('INSERT OR IGNORE INTO video_usage (streamId,ownerEmail,fileName,uploadedBytes,uploadedAt) VALUES (?,?,?,?,?)')
      .run(stream.streamId, stream.ownerEmail, stream.fileName, stream.receivedBytes, uploadedAt);
  }

  static addVideoWatchTime(streamId, elapsed) {
    db.prepare('UPDATE video_usage SET watchMs=watchMs+? WHERE streamId=?').run(elapsed, streamId);
  }

  static getVideoUsage(email) {
    return db.prepare('SELECT fileName,uploadedBytes,uploadedAt,watchMs FROM video_usage WHERE ownerEmail=? ORDER BY uploadedAt DESC LIMIT 50').all(email);
  }
  static saveStoredStream(stream) {
    try {
      const now = Date.now();
      const createdAt = stream.createdAt || now;
      const expiresAt = stream.watchExpiresAt || stream.idleExpiresAt || (now + 35 * 60 * 1000);
      db.prepare(`INSERT INTO stored_streams (streamId, roomId, fileName, mimeType, fileSize, createdAt, expiresAt) VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(streamId) DO UPDATE SET roomId = excluded.roomId, fileName = excluded.fileName, mimeType = excluded.mimeType, fileSize = excluded.fileSize, expiresAt = excluded.expiresAt`)
        .run(stream.streamId, stream.roomId, stream.fileName, stream.mimeType, stream.fileSize, createdAt, expiresAt);
      return true;
    } catch (err) { console.warn('[DB saveStoredStream Error]', err.message); return false; }
  }

  static getStoredStream(streamId, includeExpired = false) {
    try { const stream = db.prepare('SELECT * FROM stored_streams WHERE streamId = ?').get(String(streamId || '')); return stream && (includeExpired || stream.expiresAt > Date.now()) ? stream : null; }
    catch (err) { return null; }
  }

  static getStoredStreams(limit = 100) {
    try { return db.prepare('SELECT * FROM stored_streams ORDER BY createdAt DESC LIMIT ?').all(Math.max(1, Math.min(500, Number(limit) || 100))); }
    catch (err) { return []; }
  }

  static pruneExpiredRateLimits() {
    try { db.prepare('DELETE FROM api_rate_limits WHERE resetTime < ?').run(Date.now()); } catch (err) {}
  }

  static deleteStoredStream(streamId) {
    try { return db.prepare('DELETE FROM stored_streams WHERE streamId = ?').run(String(streamId || '')).changes > 0; }
    catch (err) { return false; }
  }
  static incrementRateLimit(key, windowMs) {
    const now = Date.now();
    try {
      const run = db.transaction(() => {
        const current = db.prepare('SELECT totalHits, resetTime FROM api_rate_limits WHERE key = ?').get(key);
        if (!current || current.resetTime <= now) {
          const resetTime = now + windowMs;
          db.prepare('INSERT INTO api_rate_limits (key, totalHits, resetTime) VALUES (?, 1, ?) ON CONFLICT(key) DO UPDATE SET totalHits = 1, resetTime = excluded.resetTime').run(key, resetTime);
          return { totalHits: 1, resetTime };
        }
        db.prepare('UPDATE api_rate_limits SET totalHits = totalHits + 1 WHERE key = ?').run(key);
        return { totalHits: current.totalHits + 1, resetTime: current.resetTime };
      });
      return run();
    } catch (err) { return { totalHits: 1, resetTime: now + windowMs }; }
  }

  static decrementRateLimit(key) {
    try { db.prepare('UPDATE api_rate_limits SET totalHits = MAX(0, totalHits - 1) WHERE key = ?').run(key); } catch (err) {}
  }

  static resetRateLimit(key) {
    try { db.prepare('DELETE FROM api_rate_limits WHERE key = ?').run(key); } catch (err) {}
  }
  static recordSystemEvent({ level = 'info', category = 'system', action, actorId = null, targetId = null, details = null } = {}) {
    if (!action) return false;
    try {
      db.prepare('INSERT INTO system_event_logs (createdAt, level, category, action, actorId, targetId, details) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .run(Date.now(), String(level).slice(0, 16), String(category).slice(0, 32), String(action).slice(0, 100), actorId ? String(actorId).slice(0, 100) : null, targetId ? String(targetId).slice(0, 100) : null, details ? JSON.stringify(details).slice(0, 2000) : null);
      return true;
    } catch (err) { console.warn('[DB recordSystemEvent Error]', err.message); return false; }
  }

  static recordNetworkTraffic(incomingBytes = 0, outgoingBytes = 0) {
    const incoming = Math.max(0, Math.floor(Number(incomingBytes) || 0));
    const outgoing = Math.max(0, Math.floor(Number(outgoingBytes) || 0));
    try {
      db.prepare(`INSERT INTO network_traffic_daily (day, incomingBytes, outgoingBytes, requests) VALUES (?, ?, ?, 1)
        ON CONFLICT(day) DO UPDATE SET incomingBytes = incomingBytes + excluded.incomingBytes, outgoingBytes = outgoingBytes + excluded.outgoingBytes, requests = requests + 1`)
        .run(new Date().toISOString().slice(0, 10), incoming, outgoing);
      return true;
    } catch (err) { return false; }
  }

  static getNetworkTraffic(days = 30) {
    const safeDays = Math.max(1, Math.min(90, Number(days) || 30));
    const since = new Date(Date.now() - (safeDays - 1) * 86400000).toISOString().slice(0, 10);
    try {
      const daily = db.prepare('SELECT day, incomingBytes, outgoingBytes, requests FROM network_traffic_daily WHERE day >= ? ORDER BY day ASC').all(since);
      return daily.reduce((totals, row) => ({ incomingBytes: totals.incomingBytes + row.incomingBytes, outgoingBytes: totals.outgoingBytes + row.outgoingBytes, requests: totals.requests + row.requests, daily }), { incomingBytes: 0, outgoingBytes: 0, requests: 0, daily });
    } catch (err) { return { incomingBytes: 0, outgoingBytes: 0, requests: 0, daily: [] }; }
  }

  static getSystemEvents(limit = 100) {
    try { return db.prepare('SELECT id, createdAt, level, category, action, actorId, targetId, details FROM system_event_logs ORDER BY id DESC LIMIT ?').all(Math.max(1, Math.min(500, Number(limit) || 100))); }
    catch (err) { return []; }
  }

  static knowsViewer(email, viewerEmail) {
    if (!viewerEmail) return false;
    return Boolean(db.prepare('SELECT 1 FROM room_history a JOIN room_history b ON a.roomId = b.roomId WHERE a.userEmail = ? AND b.userEmail = ? LIMIT 1').get(email, viewerEmail));
  }

  static getUserByHandle(handle, viewerEmail, inviting = false) {
    const cleanHandle = String(handle || '').trim().replace(/^@/, '').toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(cleanHandle)) return null;
    try {
      const user = db.prepare("SELECT id, email, name, handle, avatar FROM users WHERE handle = ? AND status = 'ACTIVE' AND discoverable = 1").get(cleanHandle);
      if (!user) return null;
      const prefs = this.getUserSettings(user.email);
      const restricted = prefs.findme === 'friends' || (inviting && prefs.inviteme !== 'everyone');
      if (restricted && user.email !== viewerEmail && !this.knowsViewer(user.email, viewerEmail)) return null;
      const { email, ...profile } = user;
      return profile;
    }
    catch (err) { return null; }
  }

  static isHandleTaken(handle) {
    const cleanHandle = String(handle || '').trim().replace(/^@/, '').toLowerCase();
    try { return Boolean(db.prepare('SELECT 1 FROM users WHERE handle = ?').get(cleanHandle)); }
    catch (err) { return false; }
  }

  static recordAnalytics(metric, value = 1, day = new Date().toISOString().slice(0, 10)) {
    const allowed = new Set(['rooms_created', 'movies_played', 'streamed_bytes']);
    if (!allowed.has(metric)) return false;
    const amount = Math.max(0, Math.floor(Number(value) || 0));
    if (!amount) return true;
    try {
      db.prepare(`INSERT INTO analytics_daily (metric, day, value) VALUES (?, ?, ?)
        ON CONFLICT(metric, day) DO UPDATE SET value = value + excluded.value`).run(metric, day, amount);
      return true;
    } catch (err) {
      console.warn('[DB recordAnalytics Error]', err.message);
      return false;
    }
  }

  static getAdminAnalytics(days = 30) {
    const safeDays = Math.max(1, Math.min(90, Number(days) || 30));
    const since = new Date(Date.now() - (safeDays - 1) * 86400000).toISOString().slice(0, 10);
    const rows = db.prepare('SELECT metric, day, value FROM analytics_daily WHERE day >= ? ORDER BY day ASC').all(since);
    const totals = { roomsCreated: 0, moviesPlayed: 0, streamedBytes: 0 };
    const daily = new Map();
    for (const row of rows) {
      const field = row.metric === 'rooms_created' ? 'roomsCreated' : row.metric === 'movies_played' ? 'moviesPlayed' : 'streamedBytes';
      totals[field] += Number(row.value) || 0;
      if (!daily.has(row.day)) daily.set(row.day, { date: row.day, roomsCreated: 0, moviesPlayed: 0, streamedBytes: 0 });
      daily.get(row.day)[field] += Number(row.value) || 0;
    }
    return { periodDays: safeDays, totals, daily: Array.from(daily.values()) };
  }

  // Users
  static getUserByEmail(email) {
    const cleanEmail = (email || '').trim().toLowerCase();
    const stmt = db.prepare('SELECT * FROM users WHERE email = ?');
    return stmt.get(cleanEmail);
  }

  static getUserSettings(email) {
    const user = this.getUserByEmail(email);
    try { return JSON.parse(user?.settingsJson || '{}'); } catch (err) { return {}; }
  }

  static personalStats(id) {
    return db.prepare("SELECT category, action, COUNT(*) AS total, MAX(createdAt) AS latest FROM system_event_logs WHERE actorId = ? AND category IN ('auth','account','room','search','sharing','social','playback','call','payment') GROUP BY category, action ORDER BY latest DESC").all(id);
  }

  static sharePost(author, recipient, body) {
    const id = crypto.randomUUID();
    db.prepare('INSERT INTO shared_posts (id,author,recipient,body,createdAt) VALUES (?,?,?,?,?)').run(id,author,recipient,body,Date.now());
    this.recordSystemEvent({ category: 'sharing', action: 'post_shared', actorId: author });
    return id;
  }

  static inbox(id) {
    return db.prepare('SELECT p.id,u.handle,p.createdAt,p.viewedAt FROM shared_posts p JOIN users u ON u.id=p.author WHERE recipient=? ORDER BY (viewedAt IS NULL) DESC,p.createdAt DESC,p.id LIMIT 100').all(id);
  }

  static openPost(id, recipient) {
    return db.transaction(() => {
      const row = db.prepare('SELECT body FROM shared_posts WHERE id=? AND recipient=?').get(id,recipient);
      if (row && db.prepare('UPDATE shared_posts SET viewedAt=? WHERE id=? AND viewedAt IS NULL').run(Date.now(),id).changes) {
        this.recordSystemEvent({category:'sharing',action:'post_viewed',actorId:recipient});
      }
      return row;
    })();
  }

  static revokeSessions(email) {
    db.prepare('UPDATE users SET sessionVersion = sessionVersion + 1 WHERE email = ?').run(email);
    return this.getUserByEmail(email);
  }

  static pruneExpiredMessages() {
    db.prepare("DELETE FROM room_messages WHERE json_valid(data) AND json_extract(data, '$.historyExpiresAt') <= ?").run(Date.now());
  }

  static clearSentMessages(id) {
    db.prepare("DELETE FROM room_messages WHERE json_valid(data) AND json_extract(data, '$.authorAccountId') = ?").run(id);
  }

  static deleteAccount(user) {
    db.transaction(() => {
      db.prepare('DELETE FROM shared_posts WHERE author=? OR recipient=?').run(user.id,user.id);
      this.clearSentMessages(user.id);
      db.prepare('DELETE FROM video_usage WHERE ownerEmail=?').run(user.email);
      for (const table of ['watch_history', 'room_history', 'user_activities', 'upload_quota_reservations']) {
        db.prepare('DELETE FROM ' + table + ' WHERE userEmail = ?').run(user.email);
      }
      db.prepare(`UPDATE payments SET userEmail=?, userName=NULL, deviceFingerprint=NULL,
        status=CASE WHEN status='PENDING' THEN 'REJECTED' ELSE status END WHERE userEmail=?`)
        .run('deleted:' + user.id, user.email);
      this.deleteOtp(user.email);
      this.deleteOtp('login:' + user.id);
      db.prepare('DELETE FROM users WHERE id = ?').run(user.id);
      this.recordSystemEvent({ category: 'auth', action: 'account_deleted', actorId: user.id });
    })();
  }

  static saveAccountProfile(email, values) {
    return db.transaction(() => {
      const user = this.updateUserProfile(email, Object.hasOwn(values, 'about') ? { ...values, bio: values.about } : values);
      if (!user) return null;
      const settings = this.saveUserSettings(email, values);
      if (!settings) throw new Error('Could not store preferences.');
      const { password, settingsJson, signupIp, ...profile } = user;
      return { ...profile, ...settings, settings, quota: this.getUserQuota(email) };
    })();
  }

  static saveUserSettings(email, settings) {
    const keys = ['about', 'maxp', 'empty', 'ctl', 'appr', 'pw', 'exp', 'enter', 'tag', 'size', 'echo', 'coff', 'moff', 'nm', 'ni', 'nj', 'ns', 'preset', 'findme', 'inviteme', 'online', 'act', 'typing', 'relay', 'hist', 'twofa', 'lock', 'idle', 'motion'];
    const cleanEmail = String(email || '').trim().toLowerCase();
    const incoming = Object.fromEntries(keys.filter((key) => Object.hasOwn(settings || {}, key)).map((key) => [key, settings[key]]));
    const safe = { ...this.getUserSettings(cleanEmail), ...incoming };
    const existing = this.getUserByEmail(cleanEmail);
    const discoverable = Object.hasOwn(incoming, 'findme') ? Number(incoming.findme !== 'nobody') : Number(Boolean(existing?.discoverable));
    try {
      db.prepare('UPDATE users SET settingsJson = ?, discoverable = ?, updatedAt = ? WHERE email = ?').run(JSON.stringify(safe), discoverable, new Date().toISOString(), cleanEmail);
      return safe;
    } catch (err) { return null; }
  }

  static isHandleTakenExcept(handle, userId) {
    try { return Boolean(db.prepare('SELECT 1 FROM users WHERE handle = ? AND id != ?').get(String(handle || '').replace(/^@/, '').toLowerCase(), String(userId || ''))); }
    catch (err) { return false; }
  }

  static updateUserPassword(email, passwordHash) {
    try { return db.prepare('UPDATE users SET password = ?, updatedAt = ? WHERE email = ?').run(passwordHash, new Date().toISOString(), String(email || '').trim().toLowerCase()).changes === 1; }
    catch (err) { return false; }
  }

  static countSignupsByIp(ip, windowMs = 24 * 60 * 60 * 1000) {
    if (!ip) return 0;
    try {
      const cutoffIso = new Date(Date.now() - windowMs).toISOString();
      const stmt = db.prepare('SELECT COUNT(*) AS count FROM users WHERE signupIp IN (?, ?) AND createdAt >= ?');
      const result = stmt.get(String(ip).trim(), this.hashSignupIp(ip), cutoffIso);
      return result?.count || 0;
    } catch (err) {
      return 0;
    }
  }

  static hashSignupIp(ip) {
    if (!ip) return null;
    const secret = process.env.IP_HASH_SECRET || process.env.JWT_SECRET || 'local-development-only-change-before-deploy';
    return `hmac:${crypto.createHmac('sha256', secret).update(String(ip).trim()).digest('hex')}`;
  }

  static countSignupsByDevice(deviceId) {
    if (!deviceId) return 0;
    try {
      const stmt = db.prepare('SELECT COUNT(*) AS count FROM users WHERE deviceId = ?');
      const result = stmt.get(String(deviceId).trim());
      return result?.count || 0;
    } catch (err) {
      return 0;
    }
  }

  static getUserQuota(email, uploadOnly = false) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const now = Date.now();
    // Conditional rollover prevents a second worker resetting a newly spent credit.
    db.prepare(`UPDATE users SET tier='FREE', quotaPlan=NULL, weeklyUploadsUsed=0, quotaResetAt=?
      WHERE email=? AND (quotaResetAt IS NULL OR quotaResetAt <= ?)`).run(now + 7 * 86400000, cleanEmail, now);
    const user = this.getUserByEmail(cleanEmail);
    if (!user) throw new Error('Account unavailable');
    const tier = user.tier;
    const maxAllowed = tier === 'MEGA' ? 10 : tier === 'PRO' && user.quotaPlan !== 'night_owl_pass' ? 2 : 1;
    const used = Number(user.weeklyUploadsUsed);
    const resetAt = user.quotaResetAt;
    const remaining = Math.max(0, maxAllowed - used);
    const diffMs = Math.max(0, resetAt - now);
    const resetsInDays = Math.max(1, Math.ceil(diffMs / (24 * 60 * 60 * 1000)));

    if (uploadOnly) return { maxAllowed, isExhausted: remaining <= 0 };
    const balance = db.prepare('SELECT * FROM ai_message_balance WHERE userId=?').get(user.id);
    // Legacy counters lack a last-spend timestamp. Honour their existing expiry once.
    const legacyWeek = !balance && db.prepare('SELECT * FROM ai_credit_usage WHERE userId=? AND resetAt>?').get(user.id, now);
    const legacyDay = !balance && db.prepare('SELECT used FROM daily_ai_usage WHERE userId=? AND day=?')
      .get(user.id, Math.floor((now + 19800000) / 86400000));
    const dailyReset = balance?.dailyReset ?? (legacyDay?.used >= 10 ? (Math.floor((now + 19800000) / 86400000) + 1) * 86400000 - 19800000 : 0);
    const weeklyReset = balance?.weeklyReset ?? (legacyWeek?.used >= 70 ? legacyWeek.resetAt : 0);
    const dailyUsed = dailyReset && dailyReset <= now ? 0 : (balance?.dailyUsed ?? legacyDay?.used ?? 0);
    const weeklyUsed = weeklyReset && weeklyReset <= now ? 0 : (balance?.weeklyUsed ?? legacyWeek?.used ?? 0);
    return {
      tier,
      maxAllowed,
      used,
      remaining,
      aiCredits: tier === 'FREE' ? Math.max(0, 70 - weeklyUsed) : null,
      aiTodayRemaining: tier === 'FREE' ? Math.max(0, Math.min(10 - dailyUsed, 70 - weeklyUsed)) : null,
      aiDailyRemaining: Math.max(0, 10 - dailyUsed),
      aiDailyResetAt: dailyReset > now ? dailyReset : null,
      aiWeeklyResetAt: weeklyReset > now ? weeklyReset : null,
      plan: user.quotaPlan || tier,
      resetsInDays,
      isExhausted: remaining <= 0,
      resetAt
    };
  }

  static getUsageHistory(accountId) {
    return db.prepare(`
      SELECT category, action, createdAt FROM system_event_logs
      WHERE actorId = ? AND category IN ('auth','account','room','search','sharing','social','playback','call','payment')
      ORDER BY createdAt DESC, id DESC LIMIT 50
    `).all(accountId);
  }

  static reserveAiCredit(email) {
    return db.transaction(() => {
      const quota = this.getUserQuota(email);
      const user = this.getUserByEmail(email);
      if (quota.tier === 'PRO' || quota.tier === 'MEGA') {
        return true;
      }
      if (!quota.aiTodayRemaining) return false;
      const now = Date.now();
      const dailyUsed = (10 - quota.aiDailyRemaining) + 1;
      const weeklyUsed = (70 - quota.aiCredits) + 1;
      db.prepare(`INSERT INTO ai_message_balance(userId,dailyUsed,dailyReset,weeklyUsed,weeklyReset)
        VALUES (?,?,?,?,?) ON CONFLICT(userId) DO UPDATE SET
        dailyUsed=excluded.dailyUsed, dailyReset=excluded.dailyReset,
        weeklyUsed=excluded.weeklyUsed, weeklyReset=excluded.weeklyReset`)
        .run(user.id, dailyUsed, dailyUsed === 10 ? now + 86400000 : 0,
          weeklyUsed, weeklyUsed === 70 ? now + 7 * 86400000 : 0);
      return true;
    }).immediate();
  }

  static consumeUploadQuota(email) {
    return this.reserveUploadQuota(email, crypto.randomUUID());
  }

  static hasUploadQuotaReservation(email, streamId) {
    if (!email || !streamId) return false;
    try {
      return Boolean(db.prepare('SELECT 1 FROM upload_quota_reservations WHERE userEmail = ? AND streamId = ?')
        .get(String(email).trim().toLowerCase(), String(streamId).trim()));
    } catch (err) {
      console.warn('[hasUploadQuotaReservation Error]', err.message);
      return false;
    }
  }

  static reserveUploadQuota(email, streamId) {
    if (!email || !streamId) return false;
    const cleanEmail = String(email).trim().toLowerCase();
    const cleanStreamId = String(streamId).trim();
    try {
      const reserve = db.transaction(() => {
        if (db.prepare('SELECT 1 FROM upload_quota_reservations WHERE streamId=? LIMIT 1').get(cleanStreamId)) return false;
        const quota = this.getUserQuota(cleanEmail, true);
        if (quota.isExhausted) return false;
        const update = db.prepare(`
          UPDATE users SET weeklyUploadsUsed = weeklyUploadsUsed + 1
          WHERE email = ? AND weeklyUploadsUsed < ?
        `).run(cleanEmail, quota.maxAllowed);
        if (update.changes !== 1) return false;
        db.prepare('INSERT INTO upload_quota_reservations (userEmail, streamId, reservedAt) VALUES (?, ?, ?)')
          .run(cleanEmail, cleanStreamId, Date.now());
        return true;
      });
      return reserve.immediate();
    } catch (err) {
      console.warn('[reserveUploadQuota Error]', err.message);
      return false;
    }
  }

  static createVerifiedUser(user, otp) {
    const verification = this.getOtp(user.email);
    if (!verification || verification.otp !== otp || Number(verification.expiresAt) <= Date.now()) return null;
    const created = this.createUser(user, { findme: user.discoverable ? 'friends' : 'nobody', inviteme: 'friends' });
    if (!created) return null;
    try {
      db.prepare('DELETE FROM otps WHERE email=? AND otp=?').run(user.email, otp);
    } catch (error) {
      console.warn('[Signup OTP cleanup]', error.code || error.name);
    }
    return created;
  }

  static createUser(user, settings = {}) {
    const fields = {
      id: user.id,
      name: user.name,
      email: user.email.toLowerCase(),
      password: user.password,
      gender: user.gender || 'Male',
      phone: user.phone || '',
      dob: user.dob || '',
      favoriteGenre: user.favoriteGenre || 'Sci-Fi',
      bio: user.bio || 'Co-watching movies together ❤️',
      avatar: user.avatar || '',
      preferredQuality: user.preferredQuality || '1080p',
      preferredLanguage: user.preferredLanguage || 'en',
      subtitlesEnabled: user.subtitlesEnabled !== undefined ? (user.subtitlesEnabled ? 1 : 0) : 1,
      autoPlayNext: user.autoPlayNext !== undefined ? (user.autoPlayNext ? 1 : 0) : 1,
      theme: user.theme || 'dark',
      deviceId: user.deviceId || null,
      signupIp: user.signupIp ? this.hashSignupIp(user.signupIp) : null,
      handle: user.handle ? String(user.handle).replace(/^@/, '').toLowerCase() : null,
      discoverable: user.discoverable ? 1 : 0,
      tier: user.tier || 'FREE',
      weeklyUploadsUsed: Number(user.weeklyUploadsUsed) || 0,
      quotaResetAt: Number(user.quotaResetAt) || (Date.now() + 7 * 24 * 60 * 60 * 1000),
      createdAt: user.createdAt || new Date().toISOString(),
      updatedAt: user.updatedAt || new Date().toISOString(),
      settingsJson: JSON.stringify(settings)
    };
    const columns = Object.keys(fields);
    db.prepare(`INSERT INTO users (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`)
      .run(...Object.values(fields));
    const created = this.getUserByEmail(user.email);
    if (created?.id === user.id) return created;
    throw new Error('Could not confirm the new account after writing it.');
  }

  static updateUserProfile(email, profileData) {
    const cleanEmail = (email || '').trim().toLowerCase();
    const existing = this.getUserByEmail(cleanEmail);
    if (!existing) return null;

    const stmt = db.prepare(`
      UPDATE users SET
        name = @name,
        handle = @handle,
        gender = @gender,
        phone = @phone,
        dob = @dob,
        favoriteGenre = @favoriteGenre,
        bio = @bio,
        avatar = @avatar,
        preferredQuality = @preferredQuality,
        preferredLanguage = @preferredLanguage,
        subtitlesEnabled = @subtitlesEnabled,
        autoPlayNext = @autoPlayNext,
        theme = @theme,
        updatedAt = @updatedAt
      WHERE email = @email
    `);

    stmt.run({
      email: cleanEmail,
      name: profileData.name || existing.name,
      handle: profileData.handle !== undefined ? String(profileData.handle).replace(/^@/, '').toLowerCase() : existing.handle,
      gender: profileData.gender || existing.gender,
      phone: profileData.phone !== undefined ? profileData.phone : existing.phone,
      dob: profileData.dob !== undefined ? profileData.dob : existing.dob,
      favoriteGenre: profileData.favoriteGenre || existing.favoriteGenre,
      bio: profileData.bio !== undefined ? profileData.bio : existing.bio,
      avatar: profileData.avatar ?? existing.avatar,
      preferredQuality: profileData.preferredQuality || existing.preferredQuality || '1080p',
      preferredLanguage: profileData.preferredLanguage || existing.preferredLanguage || 'en',
      subtitlesEnabled: profileData.subtitlesEnabled !== undefined ? (profileData.subtitlesEnabled ? 1 : 0) : existing.subtitlesEnabled,
      autoPlayNext: profileData.autoPlayNext !== undefined ? (profileData.autoPlayNext ? 1 : 0) : existing.autoPlayNext,
      theme: profileData.theme || existing.theme || 'dark',
      updatedAt: new Date().toISOString()
    });

    return this.getUserByEmail(cleanEmail);
  }

  // OTPs
  static setOtp(email, otp, expiresAt) {
    const cleanEmail = (email || '').trim().toLowerCase();
    const stmt = db.prepare(`
      INSERT INTO otps (email, otp, expiresAt)
      VALUES (?, ?, ?)
      ON CONFLICT(email) DO UPDATE SET otp = excluded.otp, expiresAt = excluded.expiresAt
    `);
    stmt.run(cleanEmail, otp, expiresAt);
  }

  static getOtp(email) {
    const cleanEmail = (email || '').trim().toLowerCase();
    const stmt = db.prepare('SELECT * FROM otps WHERE email = ?');
    return stmt.get(cleanEmail);
  }

  static deleteOtp(email) {
    const cleanEmail = (email || '').trim().toLowerCase();
    const stmt = db.prepare('DELETE FROM otps WHERE email = ?');
    stmt.run(cleanEmail);
  }

  // Watch History
  static addWatchHistory({ userEmail, roomId, movieTitle, moviePoster, sourceType, url }) {
    if (!userEmail || !movieTitle) return;
    const stmt = db.prepare(`
      INSERT INTO watch_history (id, userEmail, roomId, movieTitle, moviePoster, sourceType, url, watchedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const id = 'his_' + Math.random().toString(36).substring(2, 9);
    stmt.run(id, userEmail.toLowerCase(), roomId || '', movieTitle, moviePoster || '', sourceType || 'direct', url || '', new Date().toISOString());
  }

  static getWatchHistory(userEmail, limit = 20) {
    const stmt = db.prepare('SELECT * FROM watch_history WHERE userEmail = ? ORDER BY watchedAt DESC LIMIT ?');
    return stmt.all((userEmail || '').toLowerCase(), limit);
  }

  // Room History
  static addRoomHistory({ userEmail, roomId, isHost }) {
    if (!userEmail || !roomId) return;
    const stmt = db.prepare(`
      INSERT INTO room_history (id, userEmail, roomId, isHost, joinedAt)
      VALUES (?, ?, ?, ?, ?)
    `);
    const id = 'rmh_' + Math.random().toString(36).substring(2, 9);
    stmt.run(id, userEmail.toLowerCase(), roomId.toLowerCase(), isHost ? 1 : 0, new Date().toISOString());
  }

  static getRoomHistory(userEmail, limit = 20) {
    const stmt = db.prepare('SELECT * FROM room_history WHERE userEmail = ? ORDER BY joinedAt DESC LIMIT ?');
    return stmt.all((userEmail || '').toLowerCase(), limit);
  }

  // Room Messages (Persistent Chat until Room is deleted)
  static saveRoomMessage(roomId, msg) {
    if (!roomId || !msg) return;
    const cleanRoomId = roomId.trim().toLowerCase();
    const id = msg.id || ('msg_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7));
    const stmt = db.prepare(`
      INSERT OR IGNORE INTO room_messages (
        id, roomId, senderId, senderName, recipientSocketId, recipientName,
        target, chatId, type, text, content, isAI, avatar, timestamp, data
      )
      VALUES (
        @id, @roomId, @senderId, @senderName, @recipientSocketId, @recipientName,
        @target, @chatId, @type, @text, @content, @isAI, @avatar, @timestamp, @data
      )
    `);

    stmt.run({
      id: String(id),
      roomId: cleanRoomId,
      senderId: msg.senderId || '',
      senderName: msg.senderName || 'Anonymous',
      recipientSocketId: msg.recipientSocketId || 'group',
      recipientName: msg.recipientName || '',
      target: msg.target || 'group',
      chatId: msg.chatId || (msg.recipientSocketId && msg.recipientSocketId !== 'group' ? `dm_${msg.recipientSocketId}` : 'group'),
      type: msg.type || 'text',
      text: msg.text || '',
      content: msg.content || '',
      isAI: msg.isAI ? 1 : 0,
      avatar: msg.avatar || '',
      timestamp: msg.timestamp || Date.now(),
      data: JSON.stringify(msg)
    });
  }

  static deleteOwnMessage(roomId, messageId, userId) {
    db.prepare(`DELETE FROM room_messages WHERE roomId=? AND id=? AND json_valid(data)
      AND json_extract(data,'$.authorAccountId')=?`).run(roomId, messageId, userId);
  }

  static getRoomMessages(roomId, limit = 200) {
    if (!roomId) return [];
    const cleanRoomId = roomId.trim().toLowerCase();
    const stmt = db.prepare('SELECT * FROM room_messages WHERE roomId = ? ORDER BY timestamp DESC, rowid DESC LIMIT ?');
    const rows = stmt.all(cleanRoomId, limit).reverse();
    return rows.map(r => {
      try {
        if (r.data) {
          const parsed = JSON.parse(r.data);
          return {
            ...parsed,
            id: r.id,
            roomId: r.roomId,
            senderId: r.senderId,
            senderName: r.senderName,
            recipientSocketId: r.recipientSocketId,
            recipientName: r.recipientName,
            target: r.target,
            chatId: r.chatId,
            type: r.type,
            text: r.text,
            content: r.content,
            isAI: r.isAI === 1,
            avatar: r.avatar,
            timestamp: r.timestamp
          };
        }
      } catch (err) {}
      return {
        id: r.id,
        roomId: r.roomId,
        senderId: r.senderId,
        senderName: r.senderName,
        recipientSocketId: r.recipientSocketId,
        recipientName: r.recipientName,
        target: r.target,
        chatId: r.chatId,
        type: r.type,
        text: r.text,
        content: r.content,
        isAI: r.isAI === 1,
        avatar: r.avatar,
        timestamp: r.timestamp
      };
    });
  }

  static deleteRoomMessages(roomId) {
    if (!roomId) return;
    const cleanRoomId = roomId.trim().toLowerCase();
    const stmt = db.prepare('DELETE FROM room_messages WHERE roomId = ?');
    stmt.run(cleanRoomId);
  }

  // --- User Activity & AI Memory Logging ---
  static logActivity(userEmail, userName, roomId, activityType, detail) {
    try {
      const id = 'act_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
      const stmt = db.prepare(`
        INSERT INTO user_activities (id, userEmail, userName, roomId, activityType, detail, timestamp)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);
      stmt.run(
        id,
        (userEmail || 'guest').toLowerCase(),
        userName || 'Guest',
        roomId || 'default',
        activityType,
        typeof detail === 'object' ? JSON.stringify(detail) : String(detail),
        Date.now()
      );
    } catch (err) {
      console.warn('[DB Log Activity Error]:', err.message);
    }
  }

  static getUserMemory(userName, userEmail, limit = 15) {
    try {
      const cleanEmail = (userEmail || '').toLowerCase();
      const stmt = db.prepare(`
        SELECT activityType, detail, timestamp FROM user_activities
        WHERE userEmail = ?
        ORDER BY timestamp DESC LIMIT ?
      `);
      return stmt.all(cleanEmail, limit);
    } catch (err) {
      console.warn('[DB Get User Memory Error]:', err.message);
      return [];
    }
  }

  // --- UPI Payments & Quota Upgrades ---
  static recordPaymentSubmission({
    id,
    userEmail,
    userName,
    planId,
    planName,
    tier,
    amount,
    upiId,
    utrNumber,
    deviceFingerprint
  }) {
    try {
      const cleanEmail = String(userEmail || '').trim().toLowerCase();
      const cleanUtr = String(utrNumber || '').trim();
      const paymentId = id || 'pay_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6);

      const stmt = db.prepare(`
        INSERT INTO payments (
          id, userEmail, userName, planId, planName, tier, amount, upiId, utrNumber,
          status, deviceFingerprint, submittedAt
        ) VALUES (
          ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?, ?
        )
      `);

      stmt.run(
        paymentId,
        cleanEmail,
        userName || 'Cinephile',
        planId || 'weekly_pro',
        planName || 'Weekly Pro Pass',
        tier || 'PRO',
        Number(amount) || 19,
        upiId || 'cypr.moviehub@okhdfcbank',
        cleanUtr,
        deviceFingerprint || null,
        Date.now()
      );

      return {
        id: paymentId,
        userEmail: cleanEmail,
        planName,
        tier,
        amount,
        utrNumber: cleanUtr,
        status: 'PENDING',
        submittedAt: Date.now()
      };
    } catch (err) {
      console.error('[DB recordPaymentSubmission Error]:', err.message);
      throw err;
    }
  }

  static getPaymentByUtr(utrNumber) {
    if (!utrNumber) return null;
    try {
      const cleanUtr = String(utrNumber).trim();
      const stmt = db.prepare('SELECT * FROM payments WHERE utrNumber = ? COLLATE NOCASE');
      return stmt.get(cleanUtr);
    } catch (err) {
      console.warn('[DB getPaymentByUtr Error]:', err.message);
      return null;
    }
  }

  static getPaymentStatus(email, id) {
    return db.prepare('SELECT status FROM payments WHERE userEmail=? AND id=?').get(email, id)?.status;
  }

  static getUserPayments(userEmail) {
    if (!userEmail) return [];
    try {
      const cleanEmail = String(userEmail).trim().toLowerCase();
      const stmt = db.prepare('SELECT id,planId,planName,tier,amount,utrNumber,status,submittedAt,reviewedAt FROM payments WHERE userEmail = ? ORDER BY submittedAt DESC LIMIT 20');
      return stmt.all(cleanEmail);
    } catch (err) {
      console.warn('[DB getUserPayments Error]:', err.message);
      return [];
    }
  }

  static getAllPayments(limit = 100) {
    try {
      const stmt = db.prepare(`SELECT p.id,u.id AS accountId,p.utrNumber,p.planName,p.amount,p.status,p.submittedAt,p.reviewedAt
        FROM payments p LEFT JOIN users u ON u.email=p.userEmail ORDER BY p.submittedAt DESC LIMIT ?`);
      return stmt.all(limit);
    } catch (err) {
      console.warn('[DB getAllPayments Error]:', err.message);
      return [];
    }
  }

  static updatePaymentStatus(id, status, reviewedBy = 'admin', notes = '') {
    try {
      return db.transaction(() => {
        const payment = db.prepare('SELECT * FROM payments WHERE id=?').get(id);
        if (!payment || payment.status !== 'PENDING') return false;
        if (status === 'APPROVED') {
          const days = payment.planId === 'night_owl_pass' ? 1 : payment.tier === 'MEGA' ? 30 : 7;
          if (!this.updateUserTier(payment.userEmail, payment.tier, days, payment.planId)) throw new Error('Account unavailable');
        }
        db.prepare('UPDATE payments SET status=?, reviewedAt=?, reviewedBy=?, notes=? WHERE id=?').run(status, Date.now(), reviewedBy, notes, id);
        return true;
      }).immediate();
    } catch (err) {
      console.error('[DB updatePaymentStatus Error]:', err.message);
      return false;
    }
  }

  static updateUserTier(email, tier = 'PRO', durationDays = 7, planId = null) {
    if (!email) return false;
    try {
      const cleanEmail = String(email).trim().toLowerCase();
      const resetAt = Date.now() + durationDays * 24 * 60 * 60 * 1000;
      return db.prepare(`
        UPDATE users
        SET tier = ?, quotaResetAt = ?, quotaPlan = ?, weeklyUploadsUsed = CASE WHEN ? IS NOT NULL OR quotaResetAt <= ? THEN 0 ELSE weeklyUploadsUsed END
        WHERE email = ?
      `).run(tier, resetAt, planId, planId, Date.now(), cleanEmail).changes === 1;
    } catch (err) {
      console.error('[DB updateUserTier Error]:', err.message);
      return false;
    }
  }

  static getAdminStats() {
    try {
      const totalUsers = db.prepare('SELECT COUNT(*) as count FROM users').get()?.count || 0;
      const freeUsers = db.prepare("SELECT COUNT(*) as count FROM users WHERE tier = 'FREE' OR tier IS NULL").get()?.count || 0;
      const proUsers = db.prepare("SELECT COUNT(*) as count FROM users WHERE tier = 'PRO'").get()?.count || 0;
      const megaUsers = db.prepare("SELECT COUNT(*) as count FROM users WHERE tier = 'MEGA'").get()?.count || 0;

      const totalRevenue = db.prepare("SELECT SUM(amount) as sum FROM payments WHERE status = 'APPROVED'").get()?.sum || 0;
      const pendingCount = db.prepare("SELECT COUNT(*) as count FROM payments WHERE status = 'PENDING'").get()?.count || 0;
      const approvedCount = db.prepare("SELECT COUNT(*) as count FROM payments WHERE status = 'APPROVED'").get()?.count || 0;
      const rejectedCount = db.prepare("SELECT COUNT(*) as count FROM payments WHERE status = 'REJECTED'").get()?.count || 0;

      return {
        totalUsers,
        tierBreakdown: { free: freeUsers, pro: proUsers, mega: megaUsers },
        totalRevenue: Math.round(totalRevenue),
        pendingCount,
        approvedCount,
        rejectedCount
      };
    } catch (err) {
      console.warn('[DB getAdminStats Error]:', err.message);
      return {
        totalUsers: 0,
        tierBreakdown: { free: 0, pro: 0, mega: 0 },
        totalRevenue: 0,
        pendingCount: 0,
        approvedCount: 0,
        rejectedCount: 0
      };
    }
  }

  static getAllUsers(limit = 100, offset = 0) {
    try {
      const stmt = db.prepare(`
        SELECT id, tier, status, weeklyUploadsUsed, quotaResetAt, createdAt
        FROM users
        ORDER BY createdAt DESC
        LIMIT ? OFFSET ?
      `);
      return stmt.all(limit, offset);
    } catch (err) {
      console.warn('[DB getAllUsers Error]:', err.message);
      return [];
    }
  }

  static countAllUsers() {
    try { return db.prepare('SELECT COUNT(*) AS count FROM users').get()?.count || 0; }
    catch (err) { console.warn('[DB countAllUsers Error]:', err.message); return 0; }
  }

  static updateUserStatus(email, status) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanStatus = String(status || '').trim().toUpperCase();
    if (!cleanEmail || !['ACTIVE', 'SUSPENDED'].includes(cleanStatus)) return false;
    try {
      return db.prepare('UPDATE users SET status = ?, updatedAt = ? WHERE email = ?').run(cleanStatus, new Date().toISOString(), cleanEmail).changes === 1;
    } catch (err) {
      console.warn('[DB updateUserStatus Error]:', err.message);
      return false;
    }
  }

  /* ── FRIENDS, FOLLOWERS, GLOBAL RANKING & USER POSTS ── */
  static _computeUserSocialStats(userId, viewerId) {
    const followersCount = db.prepare('SELECT COUNT(*) AS c FROM friend_follows WHERE followingId = ?').get(userId)?.c || 0;
    const followingCount = db.prepare('SELECT COUNT(*) AS c FROM friend_follows WHERE followerId = ?').get(userId)?.c || 0;
    const postsCount = db.prepare('SELECT COUNT(*) AS c FROM user_posts WHERE userId = ?').get(userId)?.c || 0;
    const isFollowing = viewerId
      ? Boolean(db.prepare('SELECT 1 FROM friend_follows WHERE followerId = ? AND followingId = ?').get(viewerId, userId))
      : false;
    const isFollower = viewerId
      ? Boolean(db.prepare('SELECT 1 FROM friend_follows WHERE followerId = ? AND followingId = ?').get(userId, viewerId))
      : false;

    const ranked = db.prepare(`
      SELECT u.id,
        (
          (SELECT COUNT(*) FROM friend_follows f WHERE f.followingId = u.id) * 3 +
          (SELECT COUNT(*) FROM user_posts p WHERE p.userId = u.id) * 2 +
          (SELECT COUNT(*) FROM watch_history w WHERE w.userEmail = u.email)
        ) AS score
      FROM users u
      WHERE u.status = 'ACTIVE'
      ORDER BY score DESC, u.createdAt ASC
    `).all();
    const rankIdx = ranked.findIndex(r => r.id === userId);
    const globalRank = rankIdx >= 0 ? rankIdx + 1 : ranked.length + 1;

    return { followersCount, followingCount, postsCount, globalRank, isFollowing, isFollower };
  }

  static _formatPostRow(row, author, viewerId) {
    let likes = [];
    try { likes = JSON.parse(row.likesJson || '[]'); } catch { likes = []; }
    if (!Array.isArray(likes)) likes = [];
    return {
      id: row.id,
      userId: row.userId,
      authorName: author?.name || 'Member',
      authorHandle: author?.handle || null,
      authorAvatar: author?.avatar || null,
      text: row.text,
      movieTag: row.movieTag || null,
      likesCount: likes.length,
      likedByMe: viewerId ? likes.includes(viewerId) : false,
      createdAt: row.createdAt
    };
  }

  static canViewSocialProfile(viewerId, author) {
    if (author.id === viewerId) return true;
    const viewer = db.prepare('SELECT email FROM users WHERE id=?').get(viewerId);
    return Boolean(viewer && this.getUserByHandle(author.handle, viewer.email));
  }

  static getFollowingFeed(viewerId) {
    const authors = db.prepare(`SELECT u.id,u.handle,u.name,u.avatar FROM users u
      WHERE u.status='ACTIVE' AND (u.id=? OR EXISTS
        (SELECT 1 FROM friend_follows f WHERE f.followerId=? AND f.followingId=u.id))`).all(viewerId, viewerId)
      .filter(author => this.canViewSocialProfile(viewerId, author));
    const byId = new Map(authors.map(author => [author.id, author]));
    return db.prepare(`SELECT * FROM user_posts WHERE userId IN (SELECT value FROM json_each(?))
      ORDER BY createdAt DESC,id DESC LIMIT 50`).all(JSON.stringify([...byId.keys()]))
      .map(post => this._formatPostRow(post, byId.get(post.userId), viewerId));
  }

  static getFriendsOverview(viewerId) {
    try {
      const friendRows = db.prepare(`
        SELECT u.id, u.name, u.handle, u.avatar, u.bio, u.favoriteGenre
        FROM friend_follows f
        JOIN users u ON u.id = f.followingId
        WHERE f.followerId = ? AND u.status = 'ACTIVE'
        ORDER BY f.createdAt DESC
      `).all(viewerId);

      const suggestionRows = db.prepare(`
        SELECT u.id, u.name, u.handle, u.avatar, u.bio, u.favoriteGenre
        FROM users u
        WHERE u.status = 'ACTIVE'
          AND u.id != ?
          AND u.id NOT IN (SELECT followingId FROM friend_follows WHERE followerId = ?)
        ORDER BY u.createdAt DESC
        LIMIT 20
      `).all(viewerId, viewerId);

      const enrich = (u) => ({
        ...u,
        ...this._computeUserSocialStats(u.id, viewerId),
        isMe: u.id === viewerId
      });

      return {
        feed: this.getFollowingFeed(viewerId),
        friends: friendRows.filter(u => this.canViewSocialProfile(viewerId,u)).map(enrich),
        suggestions: suggestionRows.filter(u => this.canViewSocialProfile(viewerId,u)).map(enrich),
        myStats: this._computeUserSocialStats(viewerId, viewerId)
      };
    } catch (err) {
      console.warn('[DB getFriendsOverview Error]:', err.message);
      return { friends: [], suggestions: [], myStats: { followersCount: 0, followingCount: 0, postsCount: 0, globalRank: 1 } };
    }
  }

  static searchUsersSocial(query, viewerId) {
    const clean = String(query || '').trim().replace(/^@/, '').toLowerCase();
    try {
      const rows = clean
        ? db.prepare(`
            SELECT id, email, name, handle, avatar, bio, favoriteGenre
            FROM users
            WHERE status = 'ACTIVE' AND discoverable = 1
              AND (LOWER(name) LIKE ? OR LOWER(COALESCE(handle, '')) LIKE ?)
            ORDER BY CASE WHEN id = ? THEN 1 ELSE 0 END ASC, name ASC
            LIMIT 30
          `).all(`%${clean}%`, `%${clean}%`, viewerId)
        : db.prepare(`
            SELECT id, email, name, handle, avatar, bio, favoriteGenre
            FROM users
            WHERE status = 'ACTIVE' AND discoverable = 1 AND id != ?
            ORDER BY createdAt DESC
            LIMIT 30
          `).all(viewerId);

      const viewer = db.prepare('SELECT email FROM users WHERE id = ?').get(viewerId);
      return rows.filter(u => u.id === viewerId || this.getUserByHandle(u.handle, viewer?.email)).map(({ email, ...u }) => ({
        ...u,
        ...this._computeUserSocialStats(u.id, viewerId),
        isMe: u.id === viewerId
      }));
    } catch (err) {
      console.warn('[DB searchUsersSocial Error]:', err.message);
      return [];
    }
  }

  static getUserSocialProfile(handleOrId, viewerId) {
    const clean = String(handleOrId || '').trim().replace(/^@/, '').toLowerCase();
    if (!clean) return null;
    try {
      const user = db.prepare(`
        SELECT id, name, handle, avatar, bio, favoriteGenre
        FROM users
        WHERE status = 'ACTIVE' AND (LOWER(id) = ? OR LOWER(COALESCE(handle, '')) = ?)
        LIMIT 1
      `).get(clean, clean);
      if (!user || !this.canViewSocialProfile(viewerId, user)) return null;

      const stats = this._computeUserSocialStats(user.id, viewerId);
      const postRows = db.prepare('SELECT * FROM user_posts WHERE userId = ? ORDER BY createdAt DESC LIMIT 50').all(user.id);
      const posts = postRows.map(r => this._formatPostRow(r, user, viewerId));

      return {
        ...user,
        ...stats,
        isMe: user.id === viewerId,
        posts
      };
    } catch (err) {
      console.warn('[DB getUserSocialProfile Error]:', err.message);
      return null;
    }
  }

  static toggleFollowUser(viewerId, targetUserId, desired) {
    if (!viewerId || !targetUserId || viewerId === targetUserId) return null;
    try {
      return db.transaction(() => {
        const target = db.prepare("SELECT id,handle FROM users WHERE id=? AND status='ACTIVE'").get(targetUserId);
        if (!target) return null;
        const existing = db.prepare('SELECT 1 FROM friend_follows WHERE followerId=? AND followingId=?').get(viewerId,targetUserId);
        const following = desired ?? !existing;
        if (following) {
          if (!this.canViewSocialProfile(viewerId,target)) return null;
          db.prepare('INSERT OR IGNORE INTO friend_follows(followerId,followingId,createdAt) VALUES(?,?,?)').run(viewerId,targetUserId,Date.now());
        } else {
          db.prepare('DELETE FROM friend_follows WHERE followerId=? AND followingId=?').run(viewerId,targetUserId);
        }
        if (following !== Boolean(existing)) {
          this.recordSystemEvent({ category: 'social', action: following ? 'user_followed' : 'user_unfollowed', actorId: viewerId });
        }
        return { following, ...this._computeUserSocialStats(targetUserId,viewerId) };
      }).immediate();
    } catch (err) {
      console.warn('[DB toggleFollowUser Error]:', err.message);
      return null;
    }
  }

  static createUserPost(userId, { text, movieTag }) {
    const cleanText = String(text || '').trim().slice(0, 600);
    const cleanTag = movieTag ? String(movieTag).trim().slice(0, 80) : null;
    if (!userId || !cleanText) return null;
    try {
      const user = db.prepare('SELECT id, name, handle, avatar FROM users WHERE id = ?').get(userId);
      if (!user) return null;
      const id = 'post_' + crypto.randomUUID();
      const createdAt = Date.now();
      db.prepare('INSERT INTO user_posts (id, userId, text, movieTag, likesJson, createdAt) VALUES (?, ?, ?, ?, ?, ?)')
        .run(id, userId, cleanText, cleanTag, '[]', createdAt);
      const row = db.prepare('SELECT * FROM user_posts WHERE id = ?').get(id);
      return this._formatPostRow(row, user, userId);
    } catch (err) {
      console.warn('[DB createUserPost Error]:', err.message);
      return null;
    }
  }

  static togglePostLike(postId, userId) {
    if (!postId || !userId) return null;
    try {
      const row = db.prepare('SELECT * FROM user_posts WHERE id = ?').get(postId);
      if (!row) return null;
      const author = db.prepare("SELECT id,handle FROM users WHERE id=? AND status='ACTIVE'").get(row.userId);
      if (!author || !this.canViewSocialProfile(userId,author)) return null;
      let likes = [];
      try { likes = JSON.parse(row.likesJson || '[]'); } catch { likes = []; }
      if (!Array.isArray(likes)) likes = [];
      const idx = likes.indexOf(userId);
      if (idx >= 0) likes.splice(idx, 1);
      else likes.push(userId);
      db.prepare('UPDATE user_posts SET likesJson = ? WHERE id = ?').run(JSON.stringify(likes), postId);
      return { likesCount: likes.length, likedByMe: idx < 0 };
    } catch (err) {
      console.warn('[DB togglePostLike Error]:', err.message);
      return null;
    }
  }
}

module.exports = DBService;
