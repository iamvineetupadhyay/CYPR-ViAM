const DBService = require('../services/dbService');

function requireAiCredit(req, res, next) {
  if (!DBService.reserveAiCredit(req.user.email)) {
    return res.status(429).json({ error: 'Free plan limit reached (10 AI messages per day, 70 per week).' });
  }
  next();
}

module.exports = requireAiCredit;
