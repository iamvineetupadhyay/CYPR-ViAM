const express = require('express');
const router = express.Router();
const searchController = require('../controllers/searchController');
const { searchRateLimiter } = require('../middleware/rateLimiter');

// Apply search rate limiter to protect upstream APIs and scraping pipelines
router.use(searchRateLimiter);
router.use(require('../middleware/authMiddleware').authenticateToken);
router.use((req,res,next) => {
  if (req.query.q !== undefined && (typeof req.query.q !== 'string' || req.query.q.length > 300)) {
    return res.status(400).json({ error: 'Use a search under 300 characters.' });
  }
  res.once('finish', () => {
    const supplemental = req.path === '/open' || (req.path === '/hdplay4u' && req.query.combined === '1');
    if (res.statusCode === 200 && !supplemental) {
      require('../services/dbService').recordSystemEvent({ category:'search', action:'movie_search_completed', actorId:req.user.id });
    }
  });
  next();
});

router.get('/youtube', searchController.searchYouTube);
router.get('/movies', searchController.searchMovies);
router.get('/hdhub4u', searchController.searchHdhub4u);
router.get('/hdhub4u/host', searchController.getHdhubHost);
router.get('/hdhub4u/resolve', searchController.resolveHdhub4u);
router.get('/series/servers', searchController.getSeriesServers);
router.get('/all', searchController.searchAll);
router.get('/hdplay4u', async (req, res, next) => {
  try {
    const catalog = require('../services/hdplay4u');
    const results = await catalog.search(req.query.q || 'HDPlay4u');
    if (catalog.unavailable()) return res.status(503).json({ error: 'HDPlay4u listings are unavailable.' });
    const offset = typeof req.query.offset === 'string' && /^\d{1,4}$/.test(req.query.offset) ? Number(req.query.offset) : 0;
    res.json({ movies: results.slice(offset, offset + 24), total: results.length, updating: catalog.updating() });
  } catch (error) { next(error); }
});
router.get('/open', async (req, res, next) => {
  try {
    const query = (req.query.q || '').trim();
    const catalogs = require('../services/movieCatalogs');
    const [open, hub, anime] = await Promise.allSettled([
      require('../services/openMovies').searchOpenMovies(query),
      query.length >= 3 ? catalogs.search('hdhub4u', query) : [],
      query.length >= 3 ? catalogs.search('watchanimeworld', query) : []
    ]);
    const results = [open, hub, anime].flatMap(part => part.status === 'fulfilled' ? part.value : []);
    res.json({ movies: [...new Map(results.map(item => [item.url, item])).values()] });
  } catch (error) { next(error); }
});
router.get('/neural', require('../middleware/aiCredit'), searchController.searchNeural);
router.get('/watchanimeworld', searchController.searchWatchAnimeWorld);
router.get('/watchanimeworld/resolve', searchController.resolveWatchAnimeWorld);

module.exports = router;
