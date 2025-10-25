const express = require('express');
const { addHotel, getHotels, getHotel, getHotelAvailability, getAdminHotels, upload } = require('../controllers/hotel.controller');
const { protect, authorize } = require('../middleware/auth.middleware');

const router = express.Router();

// Public routes (no auth required)
router.get('/', getHotels); // GET /api/hotels - List all available hotels
router.get('/:id', getHotel); // GET /api/hotels/:id - Get single hotel
router.get('/:id/availability', getHotelAvailability); // GET /api/hotels/:id/availability - Check hotel and room availability for booking

// Admin only routes
router.get('/admin/my-hotels', protect, authorize('admin'), getAdminHotels); // GET /api/hotels/admin/my-hotels - Get admin's hotels
router.post(
  '/',
  protect,
  authorize('admin'),
  upload.array('images', 5), // up to 5 images
  addHotel
);

module.exports = router;




