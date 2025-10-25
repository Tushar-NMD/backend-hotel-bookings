const multer = require('multer');
const path = require('path');
const { createRoomSchema, updateRoomSchema } = require('../validators/room.validators');
const { createRoom, getRoomsByHotel, getRoomById } = require('../services/room.services');

// Store uploads temporarily
const upload = multer({ dest: path.join(__dirname, '..', 'uploads') });

// POST /api/rooms/:hotelId - Add room to hotel (admin only)
const addRoom = async (req, res, next) => {
  try {
    // Handle amenities if sent as JSON string from form-data
    if (req.body.amenities && typeof req.body.amenities === 'string') {
      try {
        req.body.amenities = JSON.parse(req.body.amenities);
      } catch (e) {
        // If parsing fails, keep as string and let validation handle it
      }
    }

    const { error, value } = createRoomSchema.validate(req.body, { abortEarly: false });
    if (error) {
      error.statusCode = 422;
      return next(error);
    }

    const { hotelId } = req.params;
    const files = (req.files || []).map(f => ({ path: f.path }));
    const room = await createRoom({
      payload: value,
      files,
      userId: req.user._id,
      hotelId,
      userRole: req.user.role
    });

    res.status(201).json({
      success: true,
      message: 'Room created successfully',
      data: room
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/rooms/hotel/:hotelId - Get rooms for a hotel
const getRooms = async (req, res, next) => {
  try {
    const { hotelId } = req.params;
    const { page, limit, roomType, availability } = req.query;
    const result = await getRoomsByHotel(hotelId, { page, limit, roomType, availability });

    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};


// GET /api/rooms/:id - Get single room
const getRoom = async (req, res, next) => {
  try {
    const { id } = req.params;
    const room = await getRoomById(id);

    res.status(200).json({ success: true, data: room });
  } catch (err) {
    next(err);
  }
};


module.exports = { addRoom, getRooms, getRoom, upload };

// What this does:
// Handles room creation with image uploads
// Gets rooms by hotel (public)
// Gets single room details
// Validates input and handles errors
