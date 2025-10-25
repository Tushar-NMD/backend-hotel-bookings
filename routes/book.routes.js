const express = require('express');
const { 
  createBookingHandler, 
  getUserBookingsHandler, 
  getUserBookingsSummaryHandler,
  getBookingHandler, 
  updateBookingHandler, 
  getCancellationPolicyHandler,
  cancelBookingHandler,
  getAllBookingsHandler,
  getAdminHotelBookingsHandler,
  getAdminBookingsDashboardHandler
} = require('../controllers/book.controller');
const { protect, authorize } = require('../middleware/auth.middleware');

const router = express.Router();

// Admin routes (must come before /:id routes)
router.get('/admin/all', protect, authorize('admin'), getAllBookingsHandler); // GET /api/bookings/admin/all - Get all bookings
router.get('/admin/my-hotels', protect, authorize('admin'), getAdminHotelBookingsHandler); // GET /api/bookings/admin/my-hotels - Get bookings for admin's hotels
router.get('/admin/dashboard', protect, authorize('admin'), getAdminBookingsDashboardHandler); // GET /api/bookings/admin/dashboard - Get admin dashboard

// User routes (require authentication)
router.post('/', protect, createBookingHandler); // POST /api/bookings - Create booking
router.get('/', protect, getUserBookingsHandler); // GET /api/bookings - Get user's bookings
router.get('/dashboard/summary', protect, getUserBookingsSummaryHandler); // GET /api/bookings/dashboard/summary - Get booking dashboard
router.get('/:id', protect, getBookingHandler); // GET /api/bookings/:id - Get single booking
router.put('/:id', protect, updateBookingHandler); // PUT /api/bookings/:id - Update booking
router.get('/:id/cancellation-policy', protect, getCancellationPolicyHandler); // GET /api/bookings/:id/cancellation-policy - Get cancellation policy
router.post('/:id/cancel', protect, cancelBookingHandler); // POST /api/bookings/:id/cancel - Cancel booking

module.exports = router;
