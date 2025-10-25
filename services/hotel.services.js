const cloudinary = require('../config/cloudinary');
const Hotel = require('../models/hotel.model');

const uploadImage = async (filePath) => {
  const result = await cloudinary.uploader.upload(filePath, {
    folder: 'hotelbooking/hotels',
    resource_type: 'image',
  });
  return { url: result.secure_url, publicId: result.public_id };
};

const createHotel = async ({ payload, files, userId }) => {
  const images = [];
  for (const file of files || []) {
    const uploaded = await uploadImage(file.path);
    images.push(uploaded);
  }

  const hotel = await Hotel.create({
    ...payload,
    images,
    createdBy: userId,
  });

  return hotel;
};

// Get all available hotels with filtering and pagination
const getAllHotels = async ({ page = 1, limit = 10, city, minPrice, maxPrice, includeRooms = false }) => {
  const query = { availability: true };

  if (city) query.city = new RegExp(city, 'i');
  if (minPrice || maxPrice) {
    query.price = {};
    if (minPrice) query.price.$gte = Number(minPrice);
    if (maxPrice) query.price.$lte = Number(maxPrice);
  }

  const skip = (page - 1) * limit;

  let hotelsQuery = Hotel.find(query)
    .populate('createdBy', 'name email')
    .select('-__v')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(Number(limit));

  const hotels = await hotelsQuery;

  // If includeRooms is true, populate rooms for each hotel
  if (includeRooms) {
    const Room = require('../models/room.model');

    for (let hotel of hotels) {
      const rooms = await Room.find({
        hotel: hotel._id,
        availability: true
      })
        .select('-__v -hotel') // Exclude __v and hotel reference to avoid duplication
        .sort({ roomNumber: 1 });

      hotel._doc.rooms = rooms; // Add rooms to hotel object
      hotel._doc.totalRooms = rooms.length;
      hotel._doc.availableRooms = rooms.filter(room => room.availability).length;
    }
  }

  const total = await Hotel.countDocuments(query);

  return {
    hotels,
    pagination: {
      currentPage: Number(page),
      totalPages: Math.ceil(total / limit),
      totalHotels: total,
      hasNext: page < Math.ceil(total / limit),
      hasPrev: page > 1
    }
  };
};

// Get single hotel by ID
const getHotelById = async (hotelId, includeRooms = true) => {
  const hotel = await Hotel.findById(hotelId)
    .populate('createdBy', 'name email')
    .select('-__v');

  if (!hotel) {
    const err = new Error('Hotel not found');
    err.statusCode = 404;
    throw err;
  }

  if (!hotel.availability) {
    const err = new Error('Hotel is not available');
    err.statusCode = 400;
    throw err;
  }

  // Include rooms by default for single hotel view
  if (includeRooms) {
    const Room = require('../models/room.model');

    const rooms = await Room.find({
      hotel: hotelId,
      availability: true
    })
      .select('-__v -hotel')
      .sort({ roomNumber: 1 });

    hotel._doc.rooms = rooms;
    hotel._doc.totalRooms = rooms.length;
    hotel._doc.availableRooms = rooms.filter(room => room.availability).length;
  }

  return hotel;
};

// Check hotel and room availability for booking
const getHotelAvailabilityService = async (hotelId, { checkIn, checkOut, guests }) => {
  // Get hotel details
  const hotel = await Hotel.findById(hotelId)
    .populate('createdBy', 'name email')
    .select('-__v');
  
  if (!hotel) {
    const err = new Error('Hotel not found');
    err.statusCode = 404;
    throw err;
  }

  if (!hotel.availability) {
    const err = new Error('Hotel is not available');
    err.statusCode = 400;
    throw err;
  }

  // Get all rooms for this hotel
  const Room = require('../models/room.model');
  const Booking = require('../models/booking.model');
  
  const allRooms = await Room.find({ 
    hotel: hotelId,
    availability: true,
    capacity: { $gte: guests } // Only rooms that can accommodate the guests
  })
  .select('-__v -hotel')
  .sort({ roomNumber: 1 });

  // Check which rooms are already booked for the given dates
  const conflictingBookings = await Booking.find({
    hotel: hotelId,
    status: { $in: ['pending', 'confirmed'] },
    $or: [
      {
        checkIn: { $lt: checkOut },
        checkOut: { $gt: checkIn }
      }
    ]
  }).select('room checkIn checkOut');

  // Get list of booked room IDs (if room field exists in booking)
  const bookedRoomIds = conflictingBookings
    .filter(booking => booking.room)
    .map(booking => booking.room.toString());

  // Separate available and unavailable rooms
  const availableRooms = allRooms.filter(room => 
    !bookedRoomIds.includes(room._id.toString())
  );

  const unavailableRooms = allRooms.filter(room => 
    bookedRoomIds.includes(room._id.toString())
  );

  // Calculate total nights and pricing
  const nights = Math.ceil((checkOut - checkIn) / (1000 * 60 * 60 * 24));
  
  // Add pricing information to available rooms
  const roomsWithPricing = availableRooms.map(room => ({
    ...room._doc,
    pricePerNight: room.price,
    totalPrice: room.price * nights,
    nights: nights
  }));

  return {
    hotel: {
      _id: hotel._id,
      name: hotel.name,
      address: hotel.address,
      city: hotel.city,
      amenities: hotel.amenities,
      images: hotel.images,
      rating: hotel.rating || 0
    },
    bookingDetails: {
      checkIn,
      checkOut,
      nights,
      guests: Number(guests)
    },
    availability: {
      totalRooms: allRooms.length,
      availableRooms: availableRooms.length,
      unavailableRooms: unavailableRooms.length
    },
    rooms: {
      available: roomsWithPricing,
      unavailable: unavailableRooms.map(room => ({
        ...room._doc,
        reason: 'Already booked for selected dates'
      }))
    }
  };
};

// Get hotels created by admin with comprehensive details
const getAdminHotelsService = async (adminId, { page = 1, limit = 10, status, city, includeRooms = false, includeStats = false }) => {
  const query = { createdBy: adminId };
  
  // Add filters
  if (status !== undefined) {
    query.availability = status === 'active';
  }
  if (city) {
    query.city = new RegExp(city, 'i');
  }

  const skip = (page - 1) * limit;
  
  const hotels = await Hotel.find(query)
    .populate('createdBy', 'name email')
    .select('-__v')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(Number(limit));

  const total = await Hotel.countDocuments(query);

  // Enhance hotels with additional data
  const enhancedHotels = [];
  
  for (let hotel of hotels) {
    const hotelObj = hotel.toObject();
    
    // Add rooms if requested
    if (includeRooms) {
      const Room = require('../models/room.model');
      const rooms = await Room.find({ hotel: hotel._id })
        .select('-__v -hotel')
        .sort({ roomNumber: 1 });
      
      hotelObj.rooms = rooms;
      hotelObj.roomStats = {
        totalRooms: rooms.length,
        availableRooms: rooms.filter(room => room.availability).length,
        roomTypes: [...new Set(rooms.map(room => room.roomType))],
        priceRange: {
          min: rooms.length > 0 ? Math.min(...rooms.map(room => room.price)) : 0,
          max: rooms.length > 0 ? Math.max(...rooms.map(room => room.price)) : 0
        }
      };
    }
    
    // Add booking statistics if requested
    if (includeStats) {
      const Booking = require('../models/booking.model');
      
      // Get booking statistics
      const totalBookings = await Booking.countDocuments({ hotel: hotel._id });
      const confirmedBookings = await Booking.countDocuments({ 
        hotel: hotel._id, 
        status: 'confirmed' 
      });
      const cancelledBookings = await Booking.countDocuments({ 
        hotel: hotel._id, 
        status: 'cancelled' 
      });
      
      // Calculate revenue
      const revenueResult = await Booking.aggregate([
        { 
          $match: { 
            hotel: hotel._id, 
            status: { $in: ['confirmed', 'completed'] } 
          } 
        },
        { 
          $group: { 
            _id: null, 
            totalRevenue: { $sum: '$totalAmount' },
            averageBookingValue: { $avg: '$totalAmount' }
          } 
        }
      ]);
      
      const revenue = revenueResult.length > 0 ? revenueResult[0] : { totalRevenue: 0, averageBookingValue: 0 };
      
      // Get recent bookings
      const recentBookings = await Booking.find({ hotel: hotel._id })
        .populate('user', 'name email')
        .populate('room', 'roomNumber roomType')
        .sort({ createdAt: -1 })
        .limit(5)
        .select('user room checkIn checkOut totalAmount status createdAt');
      
      hotelObj.bookingStats = {
        totalBookings,
        confirmedBookings,
        cancelledBookings,
        totalRevenue: revenue.totalRevenue,
        averageBookingValue: Math.round(revenue.averageBookingValue || 0),
        recentBookings: recentBookings.map(booking => ({
          id: booking._id,
          guest: booking.user?.name,
          room: `${booking.room?.roomType} - Room ${booking.room?.roomNumber}`,
          checkIn: booking.checkIn,
          checkOut: booking.checkOut,
          amount: booking.totalAmount,
          status: booking.status,
          bookedAt: booking.createdAt
        }))
      };
    }
    
    // Add basic hotel statistics
    hotelObj.basicStats = {
      createdAt: hotel.createdAt,
      lastUpdated: hotel.updatedAt,
      isActive: hotel.availability,
      totalImages: hotel.images?.length || 0,
      totalAmenities: hotel.amenities?.length || 0
    };
    
    enhancedHotels.push(hotelObj);
  }

  // Calculate summary statistics
  const summary = {
    totalHotels: total,
    activeHotels: await Hotel.countDocuments({ createdBy: adminId, availability: true }),
    inactiveHotels: await Hotel.countDocuments({ createdBy: adminId, availability: false }),
    citiesCount: await Hotel.distinct('city', { createdBy: adminId }).then(cities => cities.length),
    totalRooms: 0,
    totalRevenue: 0
  };

  // Calculate total rooms and revenue if stats are included
  if (includeStats) {
    const Room = require('../models/room.model');
    const Booking = require('../models/booking.model');
    
    const adminHotelIds = hotels.map(hotel => hotel._id);
    
    summary.totalRooms = await Room.countDocuments({ hotel: { $in: adminHotelIds } });
    
    const totalRevenueResult = await Booking.aggregate([
      { $match: { hotel: { $in: adminHotelIds }, status: { $in: ['confirmed', 'completed'] } } },
      { $group: { _id: null, totalRevenue: { $sum: '$totalAmount' } } }
    ]);
    
    summary.totalRevenue = totalRevenueResult.length > 0 ? totalRevenueResult[0].totalRevenue : 0;
  }

  return {
    hotels: enhancedHotels,
    pagination: {
      currentPage: Number(page),
      totalPages: Math.ceil(total / limit),
      totalHotels: total,
      hasNext: page < Math.ceil(total / limit),
      hasPrev: page > 1
    },
    summary,
    filters: {
      status,
      city,
      includeRooms,
      includeStats
    }
  };
};

module.exports = { createHotel, getAllHotels, getHotelById, getHotelAvailabilityService, getAdminHotelsService };


