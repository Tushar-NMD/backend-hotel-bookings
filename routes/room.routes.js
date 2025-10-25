const express = require('express');
const { addRoom, getRooms, getRoom, upload } = require('../controllers/room.controller');
const { protect, authorize } = require('../middleware/auth.middleware');

const router = express.Router();

// Public routes (specific routes must come before generic ones)
router.get('/hotel/:hotelId', getRooms); // GET /api/rooms/hotel/:hotelId - Get rooms for hotel
router.get('/:id', getRoom); // GET /api/rooms/:id - Get single room

// Admin routes
router.post('/:hotelId', 
  protect, 
  authorize('admin'), 
  upload.array('images', 5), 
  addRoom
); // POST /api/rooms/:hotelId - Add room to hotel

module.exports = router;

// What this does:
// Public routes for viewing rooms
// Admin route for creating rooms
// Image upload support