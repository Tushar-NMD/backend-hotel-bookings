const { verifyPhonePePayment } = require('../services/payment.services');
const Booking = require('../models/booking.model');

// Handle PhonePe payment callback
const handlePhonePeCallback = async (req, res, next) => {
  try {
    const { transactionId, bookingId } = req.body;
    
    // Verify payment with PhonePe
    const paymentResult = await verifyPhonePePayment(transactionId);
    
    if (paymentResult.success && paymentResult.status === 'COMPLETED') {
      // Update booking status
      await Booking.findByIdAndUpdate(bookingId, {
        status: 'confirmed',
        paymentStatus: 'paid'
      });
      
      res.status(200).json({
        success: true,
        message: 'Payment successful and booking confirmed'
      });
    } else {
      // Update booking status to cancelled if payment failed
      await Booking.findByIdAndUpdate(bookingId, {
        status: 'cancelled',
        paymentStatus: 'pending'
      });
      
      res.status(400).json({
        success: false,
        message: 'Payment failed'
      });
    }
  } catch (err) {
    next(err);
  }
};

// Handle Razorpay payment callback
const handleRazorpayCallback = async (req, res, next) => {
  try {
    const { razorpay_payment_id, razorpay_order_id, razorpay_signature, bookingId } = req.body;
    
    // In production, verify the signature here
    // For now, we'll assume payment is successful if we receive these parameters
    
    if (razorpay_payment_id && razorpay_order_id) {
      // Update booking status
      await Booking.findByIdAndUpdate(bookingId, {
        status: 'confirmed',
        paymentStatus: 'paid'
      });
      
      res.status(200).json({
        success: true,
        message: 'Payment successful and booking confirmed'
      });
    } else {
      res.status(400).json({
        success: false,
        message: 'Payment verification failed'
      });
    }
  } catch (err) {
    next(err);
  }
};

// Verify payment status for a booking
const verifyPaymentStatus = async (req, res, next) => {
  try {
    const { bookingId } = req.params;
    
    const booking = await Booking.findOne({ 
      _id: bookingId, 
      user: req.user._id 
    })
    .populate('hotel', 'name address city')
    .populate('room', 'roomNumber roomType');
    
    if (!booking) {
      const err = new Error('Booking not found');
      err.statusCode = 404;
      return next(err);
    }
    
    res.status(200).json({
      success: true,
      data: {
        bookingId: booking._id,
        status: booking.status,
        paymentStatus: booking.paymentStatus,
        totalAmount: booking.totalAmount,
        hotel: booking.hotel,
        room: booking.room,
        checkIn: booking.checkIn,
        checkOut: booking.checkOut
      }
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  handlePhonePeCallback,
  handleRazorpayCallback,
  verifyPaymentStatus
};