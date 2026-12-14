const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || (process.env.NODE_ENV === 'production' ? '' : 'local-development-only-change-before-deploy');
if (!JWT_SECRET) throw new Error('JWT_SECRET must be set before starting in production.');

/**
 * Hash a plain text password using bcrypt
 */
async function hashPassword(password) {
  const salt = await bcrypt.genSalt(12);
  return bcrypt.hash(password, salt);
}

/**
 * Compare plain password against stored hash (or fallback plaintext check for demo legacy)
 */
async function comparePassword(plainPassword, storedPassword) {
  if (!storedPassword) return false;
  if (storedPassword.startsWith('$2a$') || storedPassword.startsWith('$2b$')) {
    return bcrypt.compare(plainPassword, storedPassword);
  }
  return plainPassword === storedPassword;
}

/**
 * Generate JWT token for user session
 */
function generateToken(userPayload) {
  return jwt.sign(
    {
      id: userPayload.id,
      email: userPayload.email,
      name: userPayload.name,
      sessionVersion: userPayload.sessionVersion || 0,
      handle: userPayload.handle
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

/**
 * Verify JWT token
 */
function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (err) {
    return null;
  }
}

function generateStreamAccessToken(streamId, roomId, viewer) {
  return jwt.sign({ scope: 'room-stream', streamId: String(streamId), roomId: String(roomId).toLowerCase(),
    accountId: viewer.id, accountEmail: viewer.email, accountSession: viewer.sessionVersion || 0 }, JWT_SECRET, { expiresIn: '5h' });
}

function verifyStreamAccessToken(token, streamId) {
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    return decoded.scope === 'room-stream' && decoded.streamId === String(streamId) ? decoded : null;
  } catch (err) { return null; }
}

module.exports = {
  hashPassword,
  comparePassword,
  generateToken,
  verifyToken,
  generateStreamAccessToken,
  verifyStreamAccessToken
};
