const cloudinary = require('../config/cloudinary');
const Room = require('../models/room.model');
const Hotel = require('../models/hotel.model');

const uploadImage = async (filePath) => {
  const result = await cloudinary.uploader.upload(filePath, {
    folder: 'hotelbooking/rooms',
    resource_type: 'image',
  });
  return { url: result.secure_url, publicId: result.public_id };
};

// Create room for a hotel
const createRoom = async ({ payload, files, userId, hotelId, userRole }) => {
  // Verify hotel exists and user owns it
  const hotel = await Hotel.findById(hotelId);
  if (!hotel) {
    const err = new Error('Hotel not found');
    err.statusCode = 404;
    throw err;
  }

  // Allow if user is admin or owns the hotel
  if (userRole !== 'admin' && hotel.createdBy.toString() !== userId) {
    const err = new Error('Not authorized to add rooms to this hotel');
    err.statusCode = 403;
    throw err;
  }

  // Upload images
  const images = [];
  for (const file of files || []) {
    const uploaded = await uploadImage(file.path);
    images.push(uploaded);
  }

  const room = await Room.create({
    ...payload,
    hotel: hotelId,
    images,
    createdBy: userId,
  });

  return room;
};

// Get rooms for a specific hotel
const getRoomsByHotel = async (hotelId, { page = 1, limit = 10, roomType, availability }) => {
  const query = { hotel: hotelId };
  
  if (roomType) query.roomType = roomType;
  if (availability !== undefined) query.availability = availability === 'true';

  const skip = (page - 1) * limit;
  
  const rooms = await Room.find(query)
    .populate('hotel', 'name address city')
    .select('-__v')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(Number(limit));

  const total = await Room.countDocuments(query);

  return {
    rooms,
    pagination: {
      currentPage: Number(page),
      totalPages: Math.ceil(total / limit),
      totalRooms: total,
      hasNext: page < Math.ceil(total / limit),
      hasPrev: page > 1
    }
  };
};

// Get single room
const getRoomById = async (roomId) => {
  const room = await Room.findById(roomId)
    .populate('hotel', 'name address city')
    .select('-__v');
  
  if (!room) {
    const err = new Error('Room not found');
    err.statusCode = 404;
    throw err;
  }

  return room;
};

module.exports = { createRoom, getRoomsByHotel, getRoomById };

// What this does:
// Creates rooms for hotels (admin only)
// Uploads room images to Cloudinary
// Gets rooms by hotel with filtering
// Validates hotel ownership