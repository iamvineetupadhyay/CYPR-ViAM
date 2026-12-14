const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { otpRateLimiter, otpVerifyRateLimiter, authRateLimiter } = require('../middleware/rateLimiter');
const { authenticateToken } = require('../middleware/authMiddleware');
const DBService = require('../services/dbService');

router.post('/send-otp', otpRateLimiter, authController.sendOtp);
router.post('/verify-otp', otpVerifyRateLimiter, authController.verifyOtp);
router.post('/signup', authRateLimiter, (req, res) => {
  authController.signup(req, res).catch(error => {
    console.error('[Signup failed]', error.code || error.name);
    if (!res.headersSent) res.status(503).json({
      error: 'Could not finish signup. If your account was created, sign in with your email and password. Otherwise, try again.'
    });
  });
});
router.post('/login', authRateLimiter, authController.login);
router.put('/profile', authenticateToken, authController.updateProfile);
router.get('/profile', authenticateToken, authController.getProfile);
router.get('/users/:handle', authenticateToken, (req, res) => {
  DBService.recordSystemEvent({category:'search',action:'username_searched',actorId:req.user.id});
  const user = DBService.getUserByHandle(req.params.handle, req.user.email);
  if (!user) return res.status(404).json({ error: 'No discoverable account uses that username.' });
  res.setHeader('Cache-Control', 'no-store');
  return res.json({ user });
});

router.get('/stats', authenticateToken, (req,res) => res.json({ activity: DBService.personalStats(req.user.id) }));
router.post('/posts', authenticateToken, (req,res) => {
  const body = req.body?.body;
  if (typeof body !== 'string' || !body.trim() || body.length > 2000) return res.status(400).json({error:'Write 1 to 2000 characters.'});
  const recipient = DBService.getUserByHandle(req.body.handle,req.user.email,true);
  if (!recipient || recipient.id === req.user.id) return res.status(404).json({error:'Recipient unavailable.'});
  res.status(201).json({id:DBService.sharePost(req.user.id,recipient.id,body.trim())});
});
router.get('/posts', authenticateToken, (req,res) => res.json({posts:DBService.inbox(req.user.id)}));
router.post('/posts/:id/view', authenticateToken, (req,res) => {
  const post = DBService.openPost(req.params.id,req.user.id);
  if (!post) return res.status(404).json({error:'Post unavailable.'});
  res.json(post);
});

function forgetMessages(userId) {
  const { roomsDB } = require('../services/roomStore');
  for (const room of roomsDB.values()) {
    room.messages = (room.messages || []).filter(message => message.authorAccountId !== userId);
  }
}

function disconnectSessions(req) {
  for (const client of req.app.get('io').sockets.sockets.values()) {
    if (client.data.jwtUser?.id === req.user.id) client.disconnect(true);
  }
}

router.post('/sessions/revoke', authenticateToken, (req, res) => {
  const user = DBService.revokeSessions(req.user.email);
  disconnectSessions(req);
  DBService.recordSystemEvent({ category: 'account', action: 'sessions_revoked', actorId: req.user.id });
  return res.json({ token: require('../utils/crypto').generateToken(user) });
});
router.delete('/history/chat', authenticateToken, (req, res) => {
  DBService.clearSentMessages(req.user.id);
  forgetMessages(req.user.id);
  res.sendStatus(204);
});
router.delete('/profile', authenticateToken, (req, res) => {
  DBService.deleteAccount(req.user);
  forgetMessages(req.user.id);
  disconnectSessions(req);
  res.sendStatus(204);
});

// History routes
router.post('/history/watch', authenticateToken, authController.addWatchHistory);
router.get('/history/watch', authenticateToken, authController.getWatchHistory);
router.post('/history/room', authenticateToken, authController.addRoomHistory);
router.get('/history/room', authenticateToken, authController.getRoomHistory);

module.exports = router;
