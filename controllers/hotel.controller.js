const multer = require('multer');
const path = require('path');
const { createHotelSchema } = require('../validators/hotel.validators');
const { createHotel, getAllHotels, getHotelById, getHotelAvailabilityService, getAdminHotelsService } = require('../services/hotel.services');

// Store uploads temporarily on disk; in production we immediately push to Cloudinary
const upload = multer({ dest: path.join(__dirname, '..', 'uploads') });

const addHotel = async (req, res, next) => {
  try {
    const { error, value } = createHotelSchema.validate(req.body, { abortEarly: false });
    if (error) {
      error.statusCode = 422;
      return next(error);
    }

    const files = (req.files || []).map(f => ({ path: f.path }));
    const hotel = await createHotel({ payload: value, files, userId: req.user._id });
    res.status(201).json({ success: true, message: 'Hotel created', data: hotel });
  } catch (err) {
    next(err);
  }
};

// GET /api/hotels - List all available hotels (public)
const getHotels = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, city, minPrice, maxPrice, includeRooms } = req.query;
    const hotels = await getAllHotels({ 
      page, 
      limit, 
      city, 
      minPrice, 
      maxPrice, 
      includeRooms: includeRooms === 'true' 
    });
    res.status(200).json({ success: true, data: hotels });
  } catch (err) {
    next(err);
  }
};

// GET /api/hotels/:id - Get single hotel details (public)
const getHotel = async (req, res, next) => {
  try {
    const { id } = req.params;
    const hotel = await getHotelById(id);
    res.status(200).json({ success: true, data: hotel });
  } catch (err) {
    next(err);
  }
};

// GET /api/hotels/:id/availability - Check hotel and room availability for booking
const getHotelAvailability = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { checkIn, checkOut, guests = 1 } = req.query;

    // Validate required parameters
    if (!checkIn || !checkOut) {
      const err = new Error('Check-in and check-out dates are required');
      err.statusCode = 400;
      return next(err);
    }

    // Validate dates
    const checkInDate = new Date(checkIn);
    const checkOutDate = new Date(checkOut);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (checkInDate < today) {
      const err = new Error('Check-in date cannot be in the past');
      err.statusCode = 400;
      return next(err);
    }

    if (checkOutDate <= checkInDate) {
      const err = new Error('Check-out date must be after check-in date');
      err.statusCode = 400;
      return next(err);
    }

    const availability = await getHotelAvailabilityService(id, {
      checkIn: checkInDate,
      checkOut: checkOutDate,
      guests: Number(guests)
    });

    res.status(200).json({ success: true, data: availability });
  } catch (err) {
    next(err);
  }
};

// GET /api/hotels/admin/my-hotels - Get hotels created by admin
const getAdminHotels = async (req, res, next) => {
  try {
    const { 
      page = 1, 
      limit = 10, 
      status, 
      city, 
      includeRooms = false,
      includeStats = false 
    } = req.query;
    
    const result = await getAdminHotelsService(req.user._id, {
      page,
      limit,
      status,
      city,
      includeRooms: includeRooms === 'true',
      includeStats: includeStats === 'true'
    });
    
    res.status(200).json({
      success: true,
      data: result
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { addHotel, getHotels, getHotel, getHotelAvailability, getAdminHotels, upload };






