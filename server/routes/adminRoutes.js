const express = require('express');
const router = express.Router();
const AdminController = require('../controllers/adminController');
const { adminAuthRateLimiter } = require('../middleware/rateLimiter');

// Public Admin Login / Verify PIN
router.post('/auth', adminAuthRateLimiter, AdminController.login);

// Protected Admin Routes (Requires x-admin-pin header)
router.use(AdminController.verifyAdmin);

// Dashboard KPIs & Analytics
router.get('/stats', AdminController.getStats);
router.get('/logs', AdminController.getLogs);
router.get('/bandwidth', AdminController.getBandwidth);

// Payments & UTR Ledger
router.get('/payments', AdminController.getPayments);
router.post('/payments/approve', AdminController.approvePayment);
router.post('/payments/reject', AdminController.rejectPayment);

// Cloudflare Streams & Auto-Purge Manager
router.get('/streams', AdminController.getStreams);
router.post('/streams/purge', AdminController.purgeStream);

// User Accounts & Manual Tier Overrides
router.get('/users', AdminController.getUsers);
router.post('/users/tier', AdminController.updateUserTier);
router.post('/users/status', AdminController.updateUserStatus);

module.exports = router;
