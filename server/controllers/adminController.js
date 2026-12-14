const DBService = require('../services/dbService');
const StreamManager = require('../services/streamManager');
const { roomsDB } = require('../services/roomStore');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');

class AdminController {
  // Middleware/helper to verify PIN
  static verifyAdmin(req, res, next) {
    const expectedPin = process.env.ADMIN_PIN;
    if (!expectedPin) return res.status(503).json({ error: 'Admin access is not configured on this server.' });
    const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    let claims;
    try { claims = jwt.verify(token, process.env.JWT_SECRET || 'local-development-only-change-before-deploy'); } catch (err) {}
    if (claims?.role !== 'admin') {
      return res.status(401).json({ error: 'Unauthorized: Invalid Admin PIN' });
    }
    req.admin = claims;
    next();
  }

  // POST /api/admin/auth
  static async login(req, res) {
    const { pin } = req.body || {};
    const expectedPin = process.env.ADMIN_PIN;
    if (!expectedPin) return res.status(503).json({ error: 'Admin access is not configured on this server.' });

    const actual = Buffer.from(String(pin || '').trim());
    const expected = Buffer.from(String(expectedPin).trim());
    if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) {
      return res.status(401).json({ error: 'Invalid Admin PIN. Please check your configuration.' });
    }
    const token = jwt.sign({ role: 'admin', subject: 'admin' }, process.env.JWT_SECRET || 'local-development-only-change-before-deploy', { expiresIn: '30m' });
    DBService.recordSystemEvent({ category: 'admin', action: 'admin_session_started' });

    return res.json({
      success: true,
      message: 'Admin authenticated successfully',
      role: 'FOUNDER_ADMIN',
      token,
      expiresIn: 1800
    });
  }

  // GET /api/admin/stats
  static async getStats(req, res) {
    try {
      const stats = DBService.getAdminStats();
      const analytics = DBService.getAdminAnalytics(30);
      const activeStreams = StreamManager.getAllActiveStreams();
      const sockets = await req.app.get('io')?.fetchSockets() || [];
      const onlineAccounts = [...new Set(sockets.map(socket => socket.data?.jwtUser?.id).filter(Boolean))];
      const liveRooms = [...roomsDB.values()].filter(room => room.users.size > 0).map(room => ({
        id: room.roomId,
        members: new Set([...room.users.values()].map(user => user.id).filter(Boolean)).size,
        playing: Boolean(room.mediaState?.isPlaying && room.mediaState?.url)
      }));

      return res.json({
        ...stats,
        activeRooms: liveRooms.length,
        activeUsers: onlineAccounts.length,
        live: {
          accounts: onlineAccounts.slice(0, 100),
          rooms: liveRooms.slice(0, 100),
          watchingRooms: liveRooms.filter(room => room.playing).length,
          watchingSeats: liveRooms.reduce((total, room) => total + (room.playing ? room.members : 0), 0),
          localUploadBytes: activeStreams.reduce((total, stream) => total + (stream.receivedBytes || 0), 0),
          storedVideoBytes: DBService.getStoredVideoBytes(),
          aiChat: DBService.getAiChatTotals()
        },
        activeStreamsCount: activeStreams.length,
        analytics,
        network: DBService.getNetworkTraffic(30),
        platform: DBService.platformAnalytics()
      });
    } catch (err) {
      console.error('[AdminController getStats Error]:', err);
      return res.status(500).json({ error: 'Failed to retrieve admin stats' });
    }
  }

  // GET /api/admin/payments
  static async getPayments(req, res) {
    try {
      const payments = DBService.getAllPayments(150);
      return res.json({ payments });
    } catch (err) {
      console.error('[AdminController getPayments Error]:', err);
      return res.status(500).json({ error: 'Failed to retrieve payments' });
    }
  }

  // POST /api/admin/payments/approve
  static async approvePayment(req, res) {
    try {
      const { paymentId, notes } = req.body || {};
      if (!paymentId) {
        return res.status(400).json({ error: 'paymentId is required' });
      }

      const success = DBService.updatePaymentStatus(paymentId, 'APPROVED', 'admin', notes || 'Approved via Admin Panel');
      if (!success) {
        return res.status(500).json({ error: 'Failed to approve payment in database' });
      }
      DBService.recordSystemEvent({ category: 'admin', action: 'payment_approved', actorId: req.admin?.subject, targetId: paymentId });

      return res.json({
        success: true,
        message: 'Payment approved successfully! User account tier and weekly upload quota have been elevated.'
      });
    } catch (err) {
      console.error('[AdminController approvePayment Error]:', err);
      return res.status(500).json({ error: 'Error approving payment' });
    }
  }

  // POST /api/admin/payments/reject
  static async rejectPayment(req, res) {
    try {
      const { paymentId, reason } = req.body || {};
      if (!paymentId) {
        return res.status(400).json({ error: 'paymentId is required' });
      }

      const success = DBService.updatePaymentStatus(paymentId, 'REJECTED', 'admin', reason || 'Invalid or duplicate UTR');
      if (!success) {
        return res.status(500).json({ error: 'Failed to reject payment' });
      }
      DBService.recordSystemEvent({ category: 'admin', action: 'payment_rejected', actorId: req.admin?.subject, targetId: paymentId });

      return res.json({
        success: true,
        message: 'Payment marked as rejected.'
      });
    } catch (err) {
      console.error('[AdminController rejectPayment Error]:', err);
      return res.status(500).json({ error: 'Error rejecting payment' });
    }
  }

  // GET /api/admin/streams
  static async getStreams(req, res) {
    try {
      const streams = StreamManager.getAllActiveStreams();
      return res.json({ streams: streams.map(({ streamId, receivedBytes, percent }) => ({ streamId, receivedBytes, percent })) });
    } catch (err) {
      console.error('[AdminController getStreams Error]:', err);
      return res.status(500).json({ error: 'Failed to retrieve streams' });
    }
  }

  static async getLogs(req, res) {
    const visible = new Set(['auth','account','room','search','sharing','social','playback','call','payment','admin']);
    return res.json({ events: DBService.getSystemEvents(500).filter(event => visible.has(event.category)).map(event => ({
      id: event.id, createdAt: event.createdAt, level: event.level, category: event.category, action: event.action,
      actorId: /^[a-z0-9_-]+$/i.test(event.actorId || '') ? event.actorId : null
    })) });
  }

  static async getBandwidth(req, res) {
    return res.json(DBService.getNetworkTraffic(req.query.days));
  }

  // POST /api/admin/streams/purge
  static async purgeStream(req, res) {
    try {
      const { streamId } = req.body || {};
      if (!streamId) {
        return res.status(400).json({ error: 'streamId is required' });
      }

      const purged = await StreamManager.cleanStream(streamId);
      if (!purged) return res.status(502).json({ error: 'The stream could not be purged from storage. Try again.' });
      DBService.recordSystemEvent({ category: 'admin', action: 'stream_purged', actorId: req.admin?.subject, targetId: streamId });
      return res.json({
        success: true,
        message: `Stream ${streamId} permanently purged.`
      });
    } catch (err) {
      console.error('[AdminController purgeStream Error]:', err);
      return res.status(500).json({ error: 'Failed to purge stream' });
    }
  }

  // GET /api/admin/users
  static async getUsers(req, res) {
    try {
      const limit = Math.max(1, Math.min(100, Number(req.query.limit) || 100));
      const offset = Math.max(0, Number(req.query.offset) || 0);
      const users = DBService.getAllUsers(limit, offset);
      return res.json({ users, total: DBService.countAllUsers(), limit, offset });
    } catch (err) {
      console.error('[AdminController getUsers Error]:', err);
      return res.status(500).json({ error: 'Failed to retrieve users' });
    }
  }

  // POST /api/admin/users/tier
  static async updateUserTier(req, res) {
    try {
      const { accountId, tier, durationDays } = req.body || {};
      const email = DBService.getAccountEmail(accountId);
      if (!email) {
        return res.status(404).json({ error: 'Account not found.' });
      }

      const success = DBService.updateUserTier(email, tier || 'PRO', Number(durationDays) || 7);
      if (success) DBService.recordSystemEvent({ category: 'admin', action: 'user_tier_changed', actorId: accountId });
      return res.json({
        success,
        message: `Account plan updated to ${tier || 'PRO'}.`
      });
    } catch (err) {
      console.error('[AdminController updateUserTier Error]:', err);
      return res.status(500).json({ error: 'Failed to update user tier' });
    }
  }

  static async updateUserStatus(req, res) {
    try {
      const { accountId, status } = req.body || {};
      const email = DBService.getAccountEmail(accountId);
      if (!email || !['ACTIVE', 'SUSPENDED'].includes(String(status || '').toUpperCase())) {
        return res.status(400).json({ error: 'A valid account ID and status are required.' });
      }
      const success = DBService.updateUserStatus(email, status);
      if (success) DBService.recordSystemEvent({ category: 'admin', action: 'user_status_changed', actorId: accountId });
      if (success && String(status).toUpperCase() === 'SUSPENDED') {
        const io = req.app.get('io');
        const sockets = io ? await io.fetchSockets() : [];
        const suspendedEmail = String(email).trim().toLowerCase();
        for (const client of sockets) {
          if (String(client.data?.jwtUser?.email || '').toLowerCase() !== suspendedEmail) continue;
          client.emit('auth-error', { message: 'This account has been suspended.' });
          client.disconnect(true);
        }
      }
      return res.json({ success, message: success ? `Account status changed to ${String(status).toUpperCase()}.` : 'Account was not found.' });
    } catch (err) {
      console.error('[AdminController updateUserStatus Error]:', err);
      return res.status(500).json({ error: 'Failed to update account status.' });
    }
  }
}

module.exports = AdminController;
