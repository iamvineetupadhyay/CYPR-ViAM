const express = require('express');
const router = express.Router();
const searchController = require('../controllers/searchController');
const { searchRateLimiter } = require('../middleware/rateLimiter');

// Apply search rate limiter to protect upstream APIs and scraping pipelines
router.use(searchRateLimiter);
router.use((req,res,next) => {
  if (req.query.q !== undefined && (typeof req.query.q !== 'string' || req.query.q.length > 300)) {
    return res.status(400).json({ error: 'Use a search under 300 characters.' });
  }
  if (!req.headers.authorization) return next();
  require('../middleware/authMiddleware').authenticateToken(req,res,() => {
    res.once('finish', () => {
      if (res.statusCode === 200) require('../services/dbService').recordSystemEvent({ category:'search', action:'movie_search_completed', actorId:req.user.id });
    });
    next();
  });
});

router.get('/youtube', searchController.searchYouTube);
router.get('/movies', searchController.searchMovies);
router.get('/hdhub4u', searchController.searchHdhub4u);
router.get('/hdhub4u/host', searchController.getHdhubHost);
router.get('/hdhub4u/resolve', searchController.resolveHdhub4u);
router.get('/series/servers', searchController.getSeriesServers);
router.get('/all', searchController.searchAll);
router.get('/neural', require('../middleware/authMiddleware').authenticateToken, require('../middleware/aiCredit'), searchController.searchNeural);
router.get('/watchanimeworld', searchController.searchWatchAnimeWorld);
router.get('/watchanimeworld/resolve', searchController.resolveWatchAnimeWorld);

module.exports = router;
