const { verifyToken } = require('../utils/crypto');
const DBService = require('../services/dbService');

function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required.' });
  }

  const decoded = verifyToken(token);
  if (!decoded) {
    return res.status(403).json({ error: 'Invalid or expired token.' });
  }

  const user = decoded.email ? DBService.getUserByEmail(decoded.email) : null;
  if (!user || user.id !== decoded.id || (decoded.sessionVersion || 0) !== user.sessionVersion || String(user.status || 'ACTIVE').toUpperCase() !== 'ACTIVE') {
    return res.status(403).json({ error: 'Account access is unavailable.' });
  }

  req.user = decoded;
  next();
}

module.exports = {
  authenticateToken
};
