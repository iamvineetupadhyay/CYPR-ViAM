const express = require('express');
const router = express.Router();
const PaymentController = require('../controllers/paymentController');

// GET /api/payments/config - Retrieve UPI Merchant VPA & Pricing Plans
router.get('/config', PaymentController.getConfig);

router.use(require('../middleware/authMiddleware').authenticateToken);
router.use((req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
});
router.get('/status', PaymentController.getStatus);

// POST /api/payments/submit - Submit 12-digit UTR Payment Verification
router.post('/submit', PaymentController.submitPayment);

// GET /api/payments/user - Retrieve user payment history
router.get('/user', PaymentController.getUserPayments);

module.exports = router;
