const express = require('express');
const { 
  handlePhonePeCallback,
  handleRazorpayCallback,
  verifyPaymentStatus
} = require('../controllers/payment.controller');
const { protect } = require('../middleware/auth.middleware');

const router = express.Router();

// Payment callback routes (no auth required for callbacks)
router.post('/phonepe/callback', handlePhonePeCallback); // POST /api/payments/phonepe/callback
router.post('/razorpay/callback', handleRazorpayCallback); // POST /api/payments/razorpay/callback

// Payment verification routes (auth required)
router.get('/verify/:bookingId', protect, verifyPaymentStatus); // GET /api/payments/verify/:bookingId

// Test route for payment configuration
router.get('/test', (req, res) => {
  res.json({
    success: true,
    message: 'Payment service is working',
    config: {
      phonepe: {
        merchantId: process.env.PHONEPE_MERCHANT_ID,
        apiUrl: process.env.PHONEPE_API_URL,
        saltKeyConfigured: !!process.env.PHONEPE_SALT_KEY
      },
      environment: {
        frontendUrl: process.env.FRONTEND_URL,
        backendUrl: process.env.BACKEND_URL
      }
    }
  });
});

// Demo payment success route
router.get('/demo/success/:bookingId', async (req, res) => {
  try {
    const { bookingId } = req.params;
    
    // Update booking status to confirmed for demo
    const Booking = require('../models/booking.model');
    await Booking.findByIdAndUpdate(bookingId, {
      status: 'confirmed',
      paymentStatus: 'paid'
    });
    
    res.json({
      success: true,
      message: 'Demo payment successful! Booking confirmed.',
      bookingId: bookingId
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to confirm demo payment'
    });
  }
});

module.exports = router;