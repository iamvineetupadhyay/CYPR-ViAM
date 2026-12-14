const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/authMiddleware');
const DBService = require('../services/dbService');

router.get('/', authenticateToken, (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const overview = DBService.getFriendsOverview(req.user.id);
  const { RoomStore } = require('../services/roomStore');
  overview.friends = overview.friends.map(friend => ({ ...friend, ...RoomStore.getFriendPresence(friend.id) }));
  return res.json(overview);
});

router.get('/search', authenticateToken, (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const users = DBService.searchUsersSocial(req.query.q || '', req.user.id);
  if (String(req.query.q || '').trim()) DBService.recordSystemEvent({ category: 'search', action: 'username_searched', actorId: req.user.id });
  return res.json({ users });
});

router.get('/profile/:handleOrId', authenticateToken, (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const profile = DBService.getUserSocialProfile(req.params.handleOrId, req.user.id);
  if (!profile) return res.status(404).json({ error: 'User profile not found.' });
  return res.json({ profile });
});

router.post('/:userId/follow', authenticateToken, (req, res) => {
  const desired = req.body?.following;
  if (desired !== undefined && typeof desired !== 'boolean') return res.status(400).json({error: 'Invalid follow state.'});
  const result = DBService.toggleFollowUser(req.user.id, req.params.userId, desired);
  if (!result) return res.status(400).json({ error: 'Could not update friend connection.' });
  return res.json(result);
});

router.post('/posts', authenticateToken, (req, res) => {
  const post = DBService.createUserPost(req.user.id, req.body || {});
  if (!post) return res.status(400).json({ error: 'Write something before posting.' });
  DBService.recordSystemEvent({ category: 'social', action: 'post_published', actorId: req.user.id });
  return res.status(201).json({ post });
});

router.post('/posts/:postId/like', authenticateToken, (req, res) => {
  const result = DBService.togglePostLike(req.params.postId, req.user.id);
  if (!result) return res.status(404).json({ error: 'Post not found.' });
  DBService.recordSystemEvent({ category: 'social', action: result.likedByMe ? 'post_liked' : 'post_unliked', actorId: req.user.id });
  return res.json(result);
});

module.exports = router;
