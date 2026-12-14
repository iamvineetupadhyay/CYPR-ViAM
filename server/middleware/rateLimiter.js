const rateLimit = require('express-rate-limit');
const DBService = require('../services/dbService');

// SQLite-backed fixed window counters are shared by every worker using this database.
// For horizontally scaled hosts, point all workers at one shared rate-limit store instead.
class SQLiteRateLimitStore {
  constructor(namespace) { this.namespace = namespace; }
  init(options) { this.windowMs = options.windowMs; }
  key(key) { return `${this.namespace}:${key}`; }
  async increment(key) { const hit = DBService.incrementRateLimit(this.key(key), this.windowMs); return { totalHits: hit.totalHits, resetTime: new Date(hit.resetTime) }; }
  async decrement(key) { DBService.decrementRateLimit(this.key(key)); }
  async resetKey(key) { DBService.resetRateLimit(this.key(key)); }
}

const sharedStore = (namespace) => new SQLiteRateLimitStore(namespace);

// 1. Rate limiter for OTP requests (max 5 requests per 15 minutes per IP)
const otpRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { error: 'Too many OTP requests from this IP. Please try again after 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
  store: sharedStore('otp')
});
const otpVerifyRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 12,
  message: { error: 'Too many verification attempts. Request a new code and try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
  store: sharedStore('otp-verify')
});

// 2. Rate limiter for Auth endpoints (login / signup max 20 per 15 minutes per IP)
const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: 'Too many authentication attempts. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
  store: sharedStore('auth')
});
const adminAuthRateLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 5, message: { error: 'Too many administrator sign-in attempts. Try again later.' }, standardHeaders: true, legacyHeaders: false, store: sharedStore('admin-auth') });

// 3. Rate limiter for Search endpoints (max 60 queries per minute per IP)
const searchRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  message: { error: 'Search rate limit exceeded. Please wait a moment before searching again.' },
  standardHeaders: true,
  legacyHeaders: false,
  store: sharedStore('search')
});

// 4. General API Rate Limiter (max 200 requests per minute per IP)
const generalApiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 200,
  message: { error: 'Too many requests. Please slow down.' },
  standardHeaders: true,
  legacyHeaders: false,
  store: sharedStore('api')
});

const streamUploadRateLimiter = rateLimit({ windowMs: 60 * 1000, max: 300, message: { error: 'Too many upload chunks. Wait a minute and retry.' }, standardHeaders: true, legacyHeaders: false, store: sharedStore('stream-upload') });
const proxyStreamRateLimiter = rateLimit({ windowMs: 60 * 1000, max: 600, message: { error: 'Too many stream requests. Wait a minute and retry.' }, standardHeaders: true, legacyHeaders: false, store: sharedStore('stream-proxy') });
const speedTestRateLimiter = rateLimit({ windowMs: 60 * 1000, max: 5, message: { error: 'Too many speed checks. Try again later.' }, standardHeaders: true, legacyHeaders: false, store: sharedStore('speed-test') });

/**
 * 5. In-Memory Socket.IO Rate Limiter / Anti-Spam Guard
 * Limits how many times a socket can emit an event within a time window.
 * @param {number} maxEvents - Max events allowed in window
 * @param {number} windowMs - Window duration in milliseconds
 */
function createSocketRateLimiter(maxEvents = 10, windowMs = 2000) {
  const eventTimestamps = new Map();

  return function isAllowed(socketId) {
    const now = Date.now();
    let timestamps = eventTimestamps.get(socketId) || [];

    // Filter out timestamps outside window
    timestamps = timestamps.filter(t => now - t < windowMs);

    if (timestamps.length >= maxEvents) {
      return false; // Rate limit exceeded
    }

    timestamps.push(now);
    eventTimestamps.set(socketId, timestamps);

    // Clean up stale entries periodically
    if (eventTimestamps.size > 5000) {
      for (const [id, tsList] of eventTimestamps.entries()) {
        if (tsList.length === 0 || now - tsList[tsList.length - 1] > windowMs * 2) {
          eventTimestamps.delete(id);
        }
      }
    }

    return true;
  };
}

module.exports = {
  otpRateLimiter,
  otpVerifyRateLimiter,
  authRateLimiter,
  adminAuthRateLimiter,
  searchRateLimiter,
  generalApiLimiter,
  streamUploadRateLimiter,
  proxyStreamRateLimiter,
  speedTestRateLimiter,
  createSocketRateLimiter
};
