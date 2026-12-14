const DBService = require('../services/dbService');

const DEFAULT_PLANS = [
  {
    id: 'weekly_pro',
    name: 'Weekly Pro Pass',
    tier: 'PRO',
    price: 19,
    currency: 'INR',
    duration: '7 Days',
    moviesAllowed: 2,
    popular: false,
    badge: 'Popular',
    tagline: 'Weekend Binge Master',
    features: [
      '2 Uploaded Movies / Week',
      '5-Hour Active Co-Watching Room',
      'Host Play/Pause/Seek Control Mode',
      'Priority Cloud CDN Bandwidth',
      'Smooth 1.20x Drift Catch-Up'
    ]
  },
  {
    id: 'monthly_mega',
    name: 'Monthly Mega Pass',
    tier: 'MEGA',
    price: 69,
    currency: 'INR',
    duration: '30 Days',
    moviesAllowed: 10,
    popular: true,
    badge: 'Best Value 🔥',
    tagline: 'Ultimate Cinephile Suite',
    features: [
      '10 Movies / Month Upload Quota',
      '5-Hour High-Speed Co-Watching Window',
      'Dual Playback: Host or Shared Control',
      'Zero-Buffer Fast CDN Relay',
      'VIP Lounge Cinephile Badge',
      '30 Days Mega Access'
    ]
  },
  {
    id: 'night_owl_pass',
    name: 'Night Owl Pass',
    tier: 'PRO',
    price: 9,
    currency: 'INR',
    duration: '24 Hours',
    moviesAllowed: 1,
    popular: false,
    badge: 'Instant',
    tagline: 'Tonight\'s Special Watch Party',
    features: [
      '1 Instant Movie Upload Slot',
      '5-Hour Continuous Watch Lounge',
      'All Co-Watching & Sync Controls',
      'Valid for 24 Hours'
    ]
  }
];

class PaymentController {
  // GET /api/payments/config
  static async getConfig(req, res) {
    try {
      const upiId = process.env.UPI_VPA || '9506185689@upi';
      const payeeName = process.env.UPI_PAYEE_NAME || 'Vineet Upadhyay';

      return res.json({
        upiId,
        payeeName,
        plans: DEFAULT_PLANS
      });
    } catch (err) {
      console.error('[PaymentController getConfig Error]:', err);
      return res.status(500).json({ error: 'Failed to retrieve payment configuration' });
    }
  }

  // POST /api/payments/submit
  static async submitPayment(req, res) {
    try {
      const {
        email,
        userName,
        planId,
        utrNumber,
        deviceFingerprint
      } = req.body || {};

      if (!email || !email.includes('@')) {
        return res.status(400).json({ error: 'A valid email address is required.' });
      }

      if (!utrNumber || String(utrNumber).trim().length !== 12) {
        return res.status(400).json({
          error: 'Please enter a valid 12-digit UTR Reference number from your UPI app (Google Pay, PhonePe, Paytm).'
        });
      }

      const cleanUtr = String(utrNumber).trim();
      if (!/^[0-9A-Za-z]{12}$/.test(cleanUtr)) {
        return res.status(400).json({
          error: 'UTR must be exactly 12 alphanumeric characters.'
        });
      }

      // Check for duplicate UTR submission
      const existing = DBService.getPaymentByUtr(cleanUtr);
      if (existing) {
        return res.status(409).json({
          error: `UTR reference ${cleanUtr} has already been submitted (Status: ${existing.status}). Please check your transaction history.`
        });
      }

      const selectedPlan = DEFAULT_PLANS.find(p => p.id === planId) || DEFAULT_PLANS[0];
      const upiId = process.env.UPI_VPA || '9506185689@upi';

      const payment = DBService.recordPaymentSubmission({
        userEmail: email.trim().toLowerCase(),
        userName: userName ? String(userName).trim() : 'Cinephile',
        planId: selectedPlan.id,
        planName: selectedPlan.name,
        tier: selectedPlan.tier,
        amount: selectedPlan.price,
        upiId,
        utrNumber: cleanUtr,
        deviceFingerprint: deviceFingerprint || null
      });

      return res.json({
        success: true,
        message: 'Payment submitted successfully! Your plan will be updated once verified.',
        payment
      });
    } catch (err) {
      console.error('[PaymentController submitPayment Error]:', err);
      return res.status(500).json({ error: 'Failed to record payment submission' });
    }
  }

  // GET /api/payments/user?email=...
  static async getUserPayments(req, res) {
    try {
      const email = req.query.email || '';
      if (!email) {
        return res.status(400).json({ error: 'Email query parameter is required' });
      }

      const payments = DBService.getUserPayments(email);
      return res.json({ payments });
    } catch (err) {
      console.error('[PaymentController getUserPayments Error]:', err);
      return res.status(500).json({ error: 'Failed to retrieve payment records' });
    }
  }
}

module.exports = PaymentController;
