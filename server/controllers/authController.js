const DBService = require('../services/dbService');
const { sendEmailOtp } = require('../services/mailerService');
const { hashPassword, comparePassword, generateToken } = require('../utils/crypto');
const { randomInt } = require('crypto');

// 1. Send OTP for Email Verification
async function sendOtp(req, res) {
  const { email } = req.body || {};
  if (typeof email !== 'string' || !email.includes('@')) {
    return res.status(400).json({ error: 'Please provide a valid email address.' });
  }

  const cleanEmail = email.trim().toLowerCase();
  const otp = String(randomInt(100000, 1000000));
  const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes

  DBService.setOtp(cleanEmail, otp, expiresAt);


  let emailPreviewUrl = null;
  try {
    const mailPromise = sendEmailOtp(cleanEmail, otp);
    const timeoutPromise = new Promise(resolve => setTimeout(() => resolve(null), 4500));
    const mailResult = await Promise.race([mailPromise, timeoutPromise]);
    if (mailResult && mailResult.previewUrl) {
      emailPreviewUrl = mailResult.previewUrl;
    }
  } catch (err) {
    console.warn(`⚠️ Failed to send OTP email:`, err.message);
  }

  res.json({
    success: true,
    message: `Verification OTP sent to ${cleanEmail}`,
    emailPreviewUrl: process.env.NODE_ENV === 'production' ? undefined : emailPreviewUrl
  });
}

// 2. Verify OTP
function verifyOtp(req, res) {
  const { email, otp } = req.body || {};
  if (typeof email !== 'string' || typeof otp !== 'string' || !email || !otp) {
    return res.status(400).json({ error: 'Email and OTP code are required.' });
  }

  const cleanEmail = email.trim().toLowerCase();
  const stored = DBService.getOtp(cleanEmail);

  if (!stored) {
    return res.status(400).json({ error: 'No OTP requested for this email or OTP expired.' });
  }

  if (Date.now() > stored.expiresAt) {
    DBService.deleteOtp(cleanEmail);
    return res.status(400).json({ error: 'OTP has expired. Please request a new code.' });
  }

  if (stored.otp !== String(otp).trim()) {
    return res.status(400).json({ error: 'Invalid 6-digit OTP code.' });
  }

  res.json({ success: true, message: 'Email verified successfully!' });
}

// 3. User Sign Up
async function signup(req, res) {
  const {
    name, handle, gender, phone, dob, favoriteGenre, bio, avatar,
    preferredQuality, preferredLanguage, subtitlesEnabled, autoPlayNext, theme,
    email, password, otp
  } = req.body || {};

  if (typeof name !== 'string' || typeof email !== 'string' || typeof password !== 'string' || typeof otp !== 'string' || !name || !email || !password || !otp || password.length > 200) {
    return res.status(400).json({ error: 'Name, email, password and OTP code are required.' });
  }

  const cleanEmail = email.trim().toLowerCase();
  const cleanHandle = String(handle || '').trim().replace(/^@/, '').toLowerCase();
  if (name.trim().length < 2 || name.trim().length > 40) return res.status(400).json({ error: 'Enter a display name between 2 and 40 characters.' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) return res.status(400).json({ error: 'Enter a valid email address.' });
  if (!/^[a-z0-9_]{3,20}$/.test(cleanHandle)) return res.status(400).json({ error: 'Use 3 to 20 letters, numbers or underscores for your username.' });
  const score = Number(password.length >= 8) + Number(/[a-z]/.test(password) && /[A-Z]/.test(password)) + Number(/\d/.test(password)) + Number(/[^A-Za-z0-9]/.test(password) || password.length >= 12);
  if (score < 3) return res.status(400).json({ error: 'Make your password stronger before creating an account.' });
  if (DBService.isHandleTaken(cleanHandle)) return res.status(409).json({ error: 'That username is taken. Try another.' });

  // Verify OTP
  const stored = DBService.getOtp(cleanEmail);
  if (!stored || stored.expiresAt <= Date.now() || stored.otp !== String(otp).trim()) {
    return res.status(400).json({ error: 'Invalid or expired OTP. Please verify your email first.' });
  }

  if (DBService.getUserByEmail(cleanEmail)) {
    return res.status(409).json({ error: 'Check your email to finish creating your account.' });
  }

  const clientIp = String(req.ip || req.socket.remoteAddress || '').trim();
  const deviceId = req.headers['x-device-id'] || req.body?.deviceId || '';

  // 1. Anti-Abuse IP Rate Check (24-hour window, max 3 accounts per IP to prevent spam while supporting shared networks)
  if (clientIp) {
    const ipSignupsCount = DBService.countSignupsByIp(clientIp);
    if (ipSignupsCount >= Math.max(1, Number(process.env.SIGNUP_MAX_PER_IP_24H) || 3)) {
      return res.status(429).json({
        error: 'Signup rate limit exceeded for this network. To protect community resources, maximum 3 accounts can be created per 24 hours from one IP.'
      });
    }
  }

  // 2. Anti-Abuse Device Fingerprint Check (max 2 accounts per physical device)
  if (deviceId) {
    const deviceSignupsCount = DBService.countSignupsByDevice(deviceId);
    if (deviceSignupsCount >= 2) {
      return res.status(403).json({
        error: 'Device account limit reached. This device is already linked to existing accounts.'
      });
    }
  }

  const hashedPassword = await hashPassword(password);

  const user = {
    id: 'usr_' + Math.random().toString(36).substring(2, 10),
    name: name.trim(),
    handle: cleanHandle,
    discoverable: req.body?.privateProfile === false,
    gender: gender || 'Rather not say',
    phone: phone ? phone.trim() : '',
    dob: dob || '',
    favoriteGenre: favoriteGenre || 'Sci-Fi',
    bio: bio || 'Co-watching movies together ❤️',
    avatar: avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
    preferredQuality: preferredQuality || '1080p',
    preferredLanguage: preferredLanguage || 'en',
    subtitlesEnabled: subtitlesEnabled !== undefined ? !!subtitlesEnabled : true,
    autoPlayNext: autoPlayNext !== undefined ? !!autoPlayNext : true,
    theme: theme || 'dark',
    deviceId: deviceId || null,
    signupIp: clientIp || null,
    tier: 'FREE',
    weeklyUploadsUsed: 0,
    quotaResetAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
    email: cleanEmail,
    password: hashedPassword,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  let savedUser;
  try { savedUser = DBService.createVerifiedUser(user, String(otp).trim()); }
  catch (err) {
    if (String(err.code || '').includes('CONSTRAINT')) return res.status(409).json({ error: 'That username is taken. Try another.' });
    throw err;
  }
  if (!savedUser) return res.status(400).json({ error: 'Verification code expired or was already used. Request a new code.' });

  DBService.recordSystemEvent({ category: 'auth', action: 'account_created', actorId: user.id });

  const { password: _, signupIp, deviceId: savedDeviceId, settingsJson, ...safeUser } = savedUser;
  const initialSettings = JSON.parse(settingsJson || '{}');
  Object.assign(safeUser, initialSettings);
  safeUser.settings = initialSettings;
  const token = generateToken(safeUser);

  res.json({ success: true, message: 'Account created successfully!', user: safeUser, token });
}

// 4. User Login
async function login(req, res) {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string' || !email || !password || password.length > 200) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const cleanEmail = email.trim().toLowerCase();
  const user = DBService.getUserByEmail(cleanEmail);

  if (!user) {
    return res.status(400).json({ error: 'Invalid email or password.' });
  }

  if (String(user.status || 'ACTIVE').toUpperCase() !== 'ACTIVE') {
    return res.status(403).json({ error: 'This account is suspended. Contact support for access.' });
  }

  const isValid = await comparePassword(password, user.password);
  if (!isValid) {
    return res.status(400).json({ error: 'Invalid email or password.' });
  }

  if (!/^\$2[aby]\$/.test(user.password)) {
    const upgradedHash = await hashPassword(password);
    DBService.updateUserPassword(cleanEmail, upgradedHash);
    user.password = upgradedHash;
  }

  const settings = DBService.getUserSettings(cleanEmail);
  if (settings.twofa) {
    const key = 'login:' + user.id;
    const supplied = req.body.otp;
    const stored = DBService.getOtp(key);
    if (!supplied) {
      if (!stored || stored.expiresAt <= Date.now()) {
        const code = String(randomInt(100000, 1000000));
        DBService.setOtp(key, code, Date.now() + 300000);
        try {
          const result = await sendEmailOtp(cleanEmail, code);
          if (!result || result.simulated || result.previewUrl) throw new Error();
        } catch {
          DBService.deleteOtp(key);
          return res.status(503).json({ error: 'Verification email could not be delivered. Try again.' });
        }
      }
      return res.status(401).json({ requiresOtp: true, error: 'Enter the six-digit code sent to your email.' });
    }
    if (!stored || Date.now() >= stored.expiresAt || stored.otp !== supplied) {
      return res.status(401).json({ requiresOtp: true, error: 'The code is incorrect or expired. Request another code.' });
    }
    DBService.deleteOtp(key);
  }

  DBService.recordSystemEvent({ category: 'auth', action: 'login_succeeded', actorId: user.id });

  const { password: _, ...safeUser } = user;
  Object.assign(safeUser, settings);
  safeUser.settings = settings;
  const token = generateToken(safeUser);

  res.json({ success: true, message: 'Logged in successfully!', user: safeUser, token });
}

// 5. Update Profile & Personalization
async function updateProfile(req, res) {
  const {
    name, gender, phone, dob, favoriteGenre, bio, avatar,
    preferredQuality, preferredLanguage, subtitlesEnabled, autoPlayNext, theme
  } = req.body || {};

  const email = req.user?.email;
  if (!email) return res.status(401).json({ error: 'Sign in to update your profile.' });
  const cleanHandle = String(req.body?.handle || '').trim().replace(/^@/, '').toLowerCase();
  if (req.body?.handle !== undefined && !/^[a-z0-9_]{3,20}$/.test(cleanHandle)) return res.status(400).json({ error: 'Use 3 to 20 letters, numbers or underscores for your username.' });
  if (req.body?.handle !== undefined && DBService.isHandleTakenExcept(cleanHandle, req.user.id)) return res.status(409).json({ error: 'That username is taken. Try another.' });
  if (req.body.twofa === true && !DBService.getUserSettings(email).twofa &&
      !process.env.BREVO_API_KEY && !process.env.RESEND_API_KEY && !(process.env.SMTP_HOST && process.env.SMTP_USER)) {
    return res.status(503).json({ error: 'Two-step sign-in requires email delivery. Contact the administrator to enable it.' });
  }
  try {
    const user = DBService.saveAccountProfile(email, {
      ...req.body, handle: req.body?.handle !== undefined ? cleanHandle : undefined
    });
    if (!user) return res.status(404).json({ error: 'Account not found.' });
    DBService.recordSystemEvent({ category: 'account', action: 'profile_updated', actorId: req.user.id });
    return res.json({ success: true, user });
  } catch {
    return res.status(500).json({ error: 'Could not save settings. Try again.' });
  }
}

function getProfile(req, res) {
  const user = DBService.getUserByEmail(req.user?.email);
  if (!user) return res.status(404).json({ error: 'Account not found.' });
  const { password: _, settingsJson, signupIp, ...safeUser } = user;
  const settings = DBService.getUserSettings(user.email);
  Object.assign(safeUser, settings);
  safeUser.settings = settings;
  return res.json({ success: true, user: { ...safeUser, quota: DBService.getUserQuota(user.email) } });
}

// 6. Add Watch History Entry
function addWatchHistory(req, res) {
  const { roomId, movieTitle, moviePoster, sourceType, url } = req.body || {};
  if (!req.user?.email || !movieTitle) return res.status(400).json({ error: 'A movie title is required.' });
  DBService.addWatchHistory({ userEmail: req.user.email, roomId, movieTitle, moviePoster, sourceType, url });
  res.json({ success: true, message: 'Watch history saved.' });
}

// 7. Get Watch History
function getWatchHistory(req, res) {
  const history = DBService.getWatchHistory(req.user.email, 30);
  res.json({ success: true, history });
}

// 8. Add Room History Entry
function addRoomHistory(req, res) {
  const { roomId, isHost } = req.body || {};
  if (!req.user?.email || !roomId) {
    return res.status(400).json({ error: 'userEmail and roomId are required.' });
  }
  DBService.addRoomHistory({ userEmail: req.user.email, roomId, isHost });
  res.json({ success: true, message: 'Room history saved.' });
}

// 9. Get Room History
function getRoomHistory(req, res) {
  const history = DBService.getRoomHistory(req.user.email, 20);
  res.json({ success: true, history });
}

module.exports = {
  sendOtp, verifyOtp, signup, login,
  updateProfile, getProfile, addWatchHistory, getWatchHistory,
  addRoomHistory, getRoomHistory
};
