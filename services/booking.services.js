const Booking = require('../models/booking.model');
const Hotel = require('../models/hotel.model');

// Create a new booking
const createBooking = async ({ userId, hotelId, roomId, checkIn, checkOut, guests, specialRequests }) => {
  const Room = require('../models/room.model');
  
  // Verify hotel exists and is available
  const hotel = await Hotel.findById(hotelId);
  if (!hotel) {
    const err = new Error('Hotel not found');
    err.statusCode = 404;
    throw err;
  }

  if (!hotel.availability) {
    const err = new Error('Hotel is not available for booking');
    err.statusCode = 400;
    throw err;
  }

  // Verify room exists and belongs to the hotel
  const room = await Room.findOne({ _id: roomId, hotel: hotelId });
  if (!room) {
    const err = new Error('Room not found or does not belong to this hotel');
    err.statusCode = 404;
    throw err;
  }

  if (!room.availability) {
    const err = new Error('Room is not available for booking');
    err.statusCode = 400;
    throw err;
  }

  // Check room capacity
  if (room.capacity < guests) {
    const err = new Error(`Room capacity is ${room.capacity}, cannot accommodate ${guests} guests`);
    err.statusCode = 400;
    throw err;
  }

  // Check for room booking conflicts
  const existingBooking = await Booking.findOne({
    room: roomId,
    status: { $in: ['pending', 'confirmed'] },
    $or: [
      { checkIn: { $lte: checkIn }, checkOut: { $gt: checkIn } },
      { checkIn: { $lt: checkOut }, checkOut: { $gte: checkOut } },
      { checkIn: { $gte: checkIn }, checkOut: { $lte: checkOut } }
    ]
  });

  if (existingBooking) {
    const err = new Error('Room is already booked for these dates');
    err.statusCode = 409;
    throw err;
  }

  // Calculate total amount (room price * number of nights)
  const nights = Math.ceil((new Date(checkOut) - new Date(checkIn)) / (1000 * 60 * 60 * 24));
  const pricePerNight = room.price;
  const totalAmount = pricePerNight * nights;

  const booking = await Booking.create({
    user: userId,
    hotel: hotelId,
    room: roomId,
    checkIn,
    checkOut,
    guests,
    nights,
    pricePerNight,
    totalAmount,
    specialRequests,
  });

  // Populate the booking with hotel, room and user details
  await booking.populate([
    { path: 'hotel', select: 'name description address city images' },
    { path: 'room', select: 'roomNumber roomType capacity amenities images' },
    { path: 'user', select: 'name email phone' }
  ]);

  return booking;
};

// Get user's bookings with complete details
const getUserBookings = async (userId, { page = 1, limit = 10, status }) => {
  const query = { user: userId };
  if (status) query.status = status;

  const skip = (page - 1) * limit;
  
  const bookings = await Booking.find(query)
    .populate({
      path: 'hotel',
      select: 'name description address city images amenities rating'
    })
    .populate({
      path: 'room', 
      select: 'roomNumber roomType capacity amenities images price'
    })
    .populate({
      path: 'user',
      select: 'name email phone'
    })
    .select('-__v')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(Number(limit));

  const total = await Booking.countDocuments(query);

  // Add additional computed fields for better frontend display
  const enhancedBookings = bookings.map(booking => {
    const bookingObj = booking.toObject();
    
    // Calculate days until check-in
    const today = new Date();
    const checkInDate = new Date(booking.checkIn);
    const daysUntilCheckIn = Math.ceil((checkInDate - today) / (1000 * 60 * 60 * 24));
    
    // Add status indicators
    bookingObj.statusInfo = {
      isUpcoming: booking.status === 'confirmed' && daysUntilCheckIn > 0,
      isActive: booking.status === 'confirmed' && daysUntilCheckIn <= 0 && daysUntilCheckIn >= -booking.nights,
      isPast: booking.status === 'completed' || daysUntilCheckIn < -booking.nights,
      isCancelled: booking.status === 'cancelled',
      daysUntilCheckIn: daysUntilCheckIn
    };
    
    // Add booking summary
    bookingObj.summary = {
      hotelName: booking.hotel?.name,
      roomInfo: `${booking.room?.roomType} - Room ${booking.room?.roomNumber}`,
      duration: `${booking.nights} night${booking.nights > 1 ? 's' : ''}`,
      guestCount: `${booking.guests} guest${booking.guests > 1 ? 's' : ''}`,
      totalAmount: booking.totalAmount,
      bookingDate: booking.createdAt
    };
    
    return bookingObj;
  });

  return {
    bookings: enhancedBookings,
    pagination: {
      currentPage: Number(page),
      totalPages: Math.ceil(total / limit),
      totalBookings: total,
      hasNext: page < Math.ceil(total / limit),
      hasPrev: page > 1
    },
    summary: {
      totalBookings: total,
      upcomingBookings: enhancedBookings.filter(b => b.statusInfo.isUpcoming).length,
      activeBookings: enhancedBookings.filter(b => b.statusInfo.isActive).length,
      pastBookings: enhancedBookings.filter(b => b.statusInfo.isPast).length,
      cancelledBookings: enhancedBookings.filter(b => b.statusInfo.isCancelled).length
    }
  };
};

// Get single booking by ID with complete details (user can only see their own)
const getBookingById = async (bookingId, userId) => {
  const booking = await Booking.findOne({ _id: bookingId, user: userId })
    .populate({
      path: 'hotel',
      select: 'name description address city images amenities rating phone email'
    })
    .populate({
      path: 'room', 
      select: 'roomNumber roomType capacity amenities images price'
    })
    .populate({
      path: 'user',
      select: 'name email phone'
    })
    .select('-__v');

  if (!booking) {
    const err = new Error('Booking not found');
    err.statusCode = 404;
    throw err;
  }

  // Add enhanced details for single booking view
  const bookingObj = booking.toObject();
  
  // Calculate days and status
  const today = new Date();
  const checkInDate = new Date(booking.checkIn);
  const checkOutDate = new Date(booking.checkOut);
  const daysUntilCheckIn = Math.ceil((checkInDate - today) / (1000 * 60 * 60 * 24));
  const daysUntilCheckOut = Math.ceil((checkOutDate - today) / (1000 * 60 * 60 * 24));
  
  bookingObj.statusInfo = {
    isUpcoming: booking.status === 'confirmed' && daysUntilCheckIn > 0,
    isActive: booking.status === 'confirmed' && daysUntilCheckIn <= 0 && daysUntilCheckOut > 0,
    isPast: booking.status === 'completed' || daysUntilCheckOut <= 0,
    isCancelled: booking.status === 'cancelled',
    daysUntilCheckIn: daysUntilCheckIn,
    daysUntilCheckOut: daysUntilCheckOut,
    canCancel: ['pending', 'confirmed'].includes(booking.status) && daysUntilCheckIn > 1
  };
  
  // Add detailed breakdown
  bookingObj.breakdown = {
    basePrice: booking.pricePerNight,
    nights: booking.nights,
    subtotal: booking.pricePerNight * booking.nights,
    taxes: 0, // Can be calculated if needed
    totalAmount: booking.totalAmount
  };

  return bookingObj;
};

// Update booking (user can only update their own)
const updateBooking = async (bookingId, userId, updateData) => {
  const booking = await Booking.findOne({ _id: bookingId, user: userId });
  
  if (!booking) {
    const err = new Error('Booking not found');
    err.statusCode = 404;
    throw err;
  }

  // Users can only cancel their own bookings
  if (updateData.status && updateData.status !== 'cancelled') {
    const err = new Error('You can only cancel bookings');
    err.statusCode = 403;
    throw err;
  }

  // Only allow cancellation if booking is pending or confirmed
  if (updateData.status === 'cancelled' && !['pending', 'confirmed'].includes(booking.status)) {
    const err = new Error('Cannot cancel this booking');
    err.statusCode = 400;
    throw err;
  }

  const updatedBooking = await Booking.findByIdAndUpdate(
    bookingId,
    updateData,
    { new: true, runValidators: true }
  ).populate('hotel', 'name description price images address city');

  return updatedBooking;
};



// Get all bookings (admin only)
const getAllBookings = async ({ page = 1, limit = 10, status, userId }) => {
  const query = {};
  if (status) query.status = status;
  if (userId) query.user = userId;

  const skip = (page - 1) * limit;
  
  const bookings = await Booking.find(query)
    .populate('hotel', 'name description price images address city')
    .populate('user', 'name email')
    .select('-__v')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(Number(limit));

  const total = await Booking.countDocuments(query);

  return {
    bookings,
    pagination: {
      currentPage: Number(page),
      totalPages: Math.ceil(total / limit),
      totalBookings: total,
      hasNext: page < Math.ceil(total / limit),
      hasPrev: page > 1
    }
  };
};


// Get user's booking dashboard summary
const getUserBookingsSummary = async (userId, { timeframe = 'all' }) => {
  const query = { user: userId };
  
  // Apply timeframe filter
  const today = new Date();
  if (timeframe === 'upcoming') {
    query.checkIn = { $gt: today };
    query.status = { $in: ['pending', 'confirmed'] };
  } else if (timeframe === 'past') {
    query.checkOut = { $lt: today };
  } else if (timeframe === 'active') {
    query.checkIn = { $lte: today };
    query.checkOut = { $gt: today };
    query.status = 'confirmed';
  }
  
  const bookings = await Booking.find(query)
    .populate({
      path: 'hotel',
      select: 'name address city images rating'
    })
    .populate({
      path: 'room', 
      select: 'roomNumber roomType images'
    })
    .sort({ checkIn: -1 });

  // Calculate statistics
  const stats = {
    totalBookings: bookings.length,
    totalSpent: bookings.reduce((sum, booking) => sum + booking.totalAmount, 0),
    totalNights: bookings.reduce((sum, booking) => sum + booking.nights, 0),
    averageRating: 0, // Can be calculated from hotel ratings
    favoriteDestinations: {},
    recentBookings: bookings.slice(0, 5),
    statusBreakdown: {
      pending: bookings.filter(b => b.status === 'pending').length,
      confirmed: bookings.filter(b => b.status === 'confirmed').length,
      completed: bookings.filter(b => b.status === 'completed').length,
      cancelled: bookings.filter(b => b.status === 'cancelled').length
    }
  };

  // Calculate favorite destinations
  bookings.forEach(booking => {
    const city = booking.hotel?.city;
    if (city) {
      stats.favoriteDestinations[city] = (stats.favoriteDestinations[city] || 0) + 1;
    }
  });

  // Convert to array and sort
  stats.favoriteDestinations = Object.entries(stats.favoriteDestinations)
    .map(([city, count]) => ({ city, bookings: count }))
    .sort((a, b) => b.bookings - a.bookings)
    .slice(0, 5);

  return {
    timeframe,
    stats,
    bookings: bookings.map(booking => ({
      _id: booking._id,
      hotel: {
        name: booking.hotel?.name,
        city: booking.hotel?.city,
        images: booking.hotel?.images?.[0] || null
      },
      room: {
        roomNumber: booking.room?.roomNumber,
        roomType: booking.room?.roomType
      },
      checkIn: booking.checkIn,
      checkOut: booking.checkOut,
      nights: booking.nights,
      guests: booking.guests,
      totalAmount: booking.totalAmount,
      status: booking.status,
      paymentStatus: booking.paymentStatus,
      createdAt: booking.createdAt
    }))
  };
};

// Cancel booking with refund calculation
const cancelBooking = async (bookingId, userId, { reason = '' }) => {
  // Get booking details
  const booking = await Booking.findOne({ _id: bookingId, user: userId })
    .populate('hotel', 'name address city')
    .populate('room', 'roomNumber roomType');
  
  if (!booking) {
    const err = new Error('Booking not found');
    err.statusCode = 404;
    throw err;
  }

  // Check if booking can be cancelled
  if (booking.status === 'cancelled') {
    const err = new Error('Booking is already cancelled');
    err.statusCode = 400;
    throw err;
  }

  if (booking.status === 'completed') {
    const err = new Error('Cannot cancel completed booking');
    err.statusCode = 400;
    throw err;
  }

  // Calculate refund based on cancellation policy
  const today = new Date();
  const checkInDate = new Date(booking.checkIn);
  const daysUntilCheckIn = Math.ceil((checkInDate - today) / (1000 * 60 * 60 * 24));
  
  let refundPolicy = {
    refundAmount: 0,
    refundPercentage: 0,
    cancellationFee: 0,
    policy: ''
  };

  // Refund policy logic
  if (daysUntilCheckIn >= 7) {
    // 7+ days: Full refund minus processing fee
    refundPolicy = {
      refundAmount: booking.totalAmount - 50, // ₹50 processing fee
      refundPercentage: 95,
      cancellationFee: 50,
      policy: 'Full refund (minus ₹50 processing fee) - 7+ days before check-in'
    };
  } else if (daysUntilCheckIn >= 3) {
    // 3-6 days: 75% refund
    refundPolicy = {
      refundAmount: Math.round(booking.totalAmount * 0.75),
      refundPercentage: 75,
      cancellationFee: Math.round(booking.totalAmount * 0.25),
      policy: '75% refund - 3-6 days before check-in'
    };
  } else if (daysUntilCheckIn >= 1) {
    // 1-2 days: 50% refund
    refundPolicy = {
      refundAmount: Math.round(booking.totalAmount * 0.50),
      refundPercentage: 50,
      cancellationFee: Math.round(booking.totalAmount * 0.50),
      policy: '50% refund - 1-2 days before check-in'
    };
  } else if (daysUntilCheckIn >= 0) {
    // Same day: 25% refund
    refundPolicy = {
      refundAmount: Math.round(booking.totalAmount * 0.25),
      refundPercentage: 25,
      cancellationFee: Math.round(booking.totalAmount * 0.75),
      policy: '25% refund - Same day cancellation'
    };
  } else {
    // After check-in: No refund
    refundPolicy = {
      refundAmount: 0,
      refundPercentage: 0,
      cancellationFee: booking.totalAmount,
      policy: 'No refund - After check-in date'
    };
  }

  // Update booking status
  const updatedBooking = await Booking.findByIdAndUpdate(
    bookingId,
    {
      status: 'cancelled',
      paymentStatus: refundPolicy.refundAmount > 0 ? 'refunded' : 'paid',
      specialRequests: reason ? `${booking.specialRequests || ''}\n\nCancellation Reason: ${reason}`.trim() : booking.specialRequests,
      cancelledAt: new Date(),
      refundAmount: refundPolicy.refundAmount,
      cancellationFee: refundPolicy.cancellationFee
    },
    { new: true, runValidators: true }
  )
  .populate('hotel', 'name address city phone email')
  .populate('room', 'roomNumber roomType')
  .populate('user', 'name email phone');

  // In a real application, you would process the refund here
  // For example: initiate refund to payment gateway, send confirmation emails, etc.

  return {
    message: `Booking cancelled successfully. ${refundPolicy.refundAmount > 0 ? `Refund of ₹${refundPolicy.refundAmount} will be processed within 5-7 business days.` : 'No refund applicable as per cancellation policy.'}`,
    booking: updatedBooking,
    refund: {
      ...refundPolicy,
      originalAmount: booking.totalAmount,
      refundStatus: refundPolicy.refundAmount > 0 ? 'pending' : 'not_applicable',
      estimatedRefundDays: refundPolicy.refundAmount > 0 ? '5-7 business days' : 'N/A'
    }
  };
};

// Get cancellation policy for a booking (without actually cancelling)
const getCancellationPolicy = async (bookingId, userId) => {
  const booking = await Booking.findOne({ _id: bookingId, user: userId })
    .populate('hotel', 'name')
    .populate('room', 'roomNumber roomType');
  
  if (!booking) {
    const err = new Error('Booking not found');
    err.statusCode = 404;
    throw err;
  }

  // Check if booking can be cancelled
  const canCancel = !['cancelled', 'completed'].includes(booking.status);
  
  if (!canCancel) {
    return {
      canCancel: false,
      reason: booking.status === 'cancelled' ? 'Booking is already cancelled' : 'Cannot cancel completed booking',
      booking: {
        id: booking._id,
        hotel: booking.hotel?.name,
        room: `${booking.room?.roomType} - Room ${booking.room?.roomNumber}`,
        status: booking.status
      }
    };
  }

  // Calculate refund policy
  const today = new Date();
  const checkInDate = new Date(booking.checkIn);
  const daysUntilCheckIn = Math.ceil((checkInDate - today) / (1000 * 60 * 60 * 24));
  
  let refundPolicy = {};

  if (daysUntilCheckIn >= 7) {
    refundPolicy = {
      refundAmount: booking.totalAmount - 50,
      refundPercentage: 95,
      cancellationFee: 50,
      policy: 'Full refund (minus ₹50 processing fee)',
      timeframe: '7+ days before check-in'
    };
  } else if (daysUntilCheckIn >= 3) {
    refundPolicy = {
      refundAmount: Math.round(booking.totalAmount * 0.75),
      refundPercentage: 75,
      cancellationFee: Math.round(booking.totalAmount * 0.25),
      policy: '75% refund',
      timeframe: '3-6 days before check-in'
    };
  } else if (daysUntilCheckIn >= 1) {
    refundPolicy = {
      refundAmount: Math.round(booking.totalAmount * 0.50),
      refundPercentage: 50,
      cancellationFee: Math.round(booking.totalAmount * 0.50),
      policy: '50% refund',
      timeframe: '1-2 days before check-in'
    };
  } else if (daysUntilCheckIn >= 0) {
    refundPolicy = {
      refundAmount: Math.round(booking.totalAmount * 0.25),
      refundPercentage: 25,
      cancellationFee: Math.round(booking.totalAmount * 0.75),
      policy: '25% refund',
      timeframe: 'Same day cancellation'
    };
  } else {
    refundPolicy = {
      refundAmount: 0,
      refundPercentage: 0,
      cancellationFee: booking.totalAmount,
      policy: 'No refund',
      timeframe: 'After check-in date'
    };
  }

  return {
    canCancel: true,
    booking: {
      id: booking._id,
      hotel: booking.hotel?.name,
      room: `${booking.room?.roomType} - Room ${booking.room?.roomNumber}`,
      checkIn: booking.checkIn,
      checkOut: booking.checkOut,
      totalAmount: booking.totalAmount,
      status: booking.status,
      daysUntilCheckIn: daysUntilCheckIn
    },
    refundPolicy: {
      ...refundPolicy,
      originalAmount: booking.totalAmount,
      refundProcessingTime: refundPolicy.refundAmount > 0 ? '5-7 business days' : 'N/A'
    },
    terms: [
      'Refund will be processed to the original payment method',
      'Processing time: 5-7 business days for refunds',
      'Cancellation fees are non-refundable',
      'Special requests and add-ons are subject to separate cancellation policies'
    ]
  };
};

// Get bookings for admin's hotels (hotel owner view)
const getAdminHotelBookings = async (adminId, { page = 1, limit = 10, status, timeframe = 'all', hotelId, roomId }) => {
  const Hotel = require('../models/hotel.model');
  
  // First, get all hotels owned by this admin
  const adminHotels = await Hotel.find({ createdBy: adminId }).select('_id name');
  const hotelIds = adminHotels.map(hotel => hotel._id);
  
  if (hotelIds.length === 0) {
    return {
      bookings: [],
      pagination: {
        currentPage: Number(page),
        totalPages: 0,
        totalBookings: 0,
        hasNext: false,
        hasPrev: false
      },
      summary: {
        totalBookings: 0,
        todayBookings: 0,
        pastBookings: 0,
        upcomingBookings: 0,
        totalRevenue: 0
      }
    };
  }

  // Build query for bookings
  const query = { hotel: { $in: hotelIds } };
  
  // Add status filter
  if (status) query.status = status;
  
  // Add hotel filter
  if (hotelId) query.hotel = hotelId;
  
  // Add room filter
  if (roomId) query.room = roomId;
  
  // Add timeframe filter
  const today = new Date();
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const endOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  
  if (timeframe === 'today') {
    // Bookings with check-in today OR currently active (checked in but not checked out)
    query.$or = [
      { checkIn: { $gte: startOfToday, $lt: endOfToday } },
      { 
        checkIn: { $lte: startOfToday }, 
        checkOut: { $gt: startOfToday },
        status: 'confirmed'
      }
    ];
  } else if (timeframe === 'past') {
    // Bookings that have ended (check-out date is in the past)
    query.checkOut = { $lt: startOfToday };
  } else if (timeframe === 'upcoming') {
    // Bookings with check-in in the future
    query.checkIn = { $gt: endOfToday };
    query.status = { $in: ['pending', 'confirmed'] };
  } else if (timeframe === 'current') {
    // Currently active bookings (checked in but not checked out)
    query.checkIn = { $lte: startOfToday };
    query.checkOut = { $gt: startOfToday };
    query.status = 'confirmed';
  }

  const skip = (page - 1) * limit;
  
  const bookings = await Booking.find(query)
    .populate({
      path: 'hotel',
      select: 'name address city images phone email'
    })
    .populate({
      path: 'room', 
      select: 'roomNumber roomType capacity amenities images'
    })
    .populate({
      path: 'user',
      select: 'name email phone'
    })
    .select('-__v')
    .sort({ checkIn: -1, createdAt: -1 })
    .skip(skip)
    .limit(Number(limit));

  const total = await Booking.countDocuments(query);

  // Calculate summary statistics
  const allBookingsQuery = { hotel: { $in: hotelIds } };
  const todayBookingsCount = await Booking.countDocuments({
    ...allBookingsQuery,
    $or: [
      { checkIn: { $gte: startOfToday, $lt: endOfToday } },
      { 
        checkIn: { $lte: startOfToday }, 
        checkOut: { $gt: startOfToday },
        status: 'confirmed'
      }
    ]
  });

  const pastBookingsCount = await Booking.countDocuments({
    ...allBookingsQuery,
    checkOut: { $lt: startOfToday }
  });

  const upcomingBookingsCount = await Booking.countDocuments({
    ...allBookingsQuery,
    checkIn: { $gt: endOfToday },
    status: { $in: ['pending', 'confirmed'] }
  });

  // Calculate total revenue
  const revenueResult = await Booking.aggregate([
    { $match: { hotel: { $in: hotelIds }, status: { $in: ['confirmed', 'completed'] } } },
    { $group: { _id: null, totalRevenue: { $sum: '$totalAmount' } } }
  ]);
  const totalRevenue = revenueResult.length > 0 ? revenueResult[0].totalRevenue : 0;

  // Enhance bookings with additional info
  const enhancedBookings = bookings.map(booking => {
    const bookingObj = booking.toObject();
    
    // Calculate status info
    const checkInDate = new Date(booking.checkIn);
    const checkOutDate = new Date(booking.checkOut);
    const daysUntilCheckIn = Math.ceil((checkInDate - today) / (1000 * 60 * 60 * 24));
    const daysUntilCheckOut = Math.ceil((checkOutDate - today) / (1000 * 60 * 60 * 24));
    
    bookingObj.statusInfo = {
      isToday: checkInDate >= startOfToday && checkInDate < endOfToday,
      isActive: checkInDate <= today && checkOutDate > today && booking.status === 'confirmed',
      isUpcoming: daysUntilCheckIn > 0 && booking.status !== 'cancelled',
      isPast: checkOutDate <= today,
      daysUntilCheckIn,
      daysUntilCheckOut
    };
    
    // Add guest summary
    bookingObj.guestSummary = {
      name: booking.user?.name,
      email: booking.user?.email,
      phone: booking.user?.phone,
      guests: booking.guests,
      nights: booking.nights
    };
    
    return bookingObj;
  });

  return {
    bookings: enhancedBookings,
    pagination: {
      currentPage: Number(page),
      totalPages: Math.ceil(total / limit),
      totalBookings: total,
      hasNext: page < Math.ceil(total / limit),
      hasPrev: page > 1
    },
    summary: {
      totalBookings: total,
      todayBookings: todayBookingsCount,
      pastBookings: pastBookingsCount,
      upcomingBookings: upcomingBookingsCount,
      totalRevenue: totalRevenue,
      adminHotels: adminHotels.map(hotel => ({ id: hotel._id, name: hotel.name }))
    },
    filters: {
      timeframe,
      status,
      hotelId,
      roomId
    }
  };
};

// Get admin bookings dashboard with detailed statistics
const getAdminBookingsDashboard = async (adminId, { timeframe = 'today' }) => {
  const Hotel = require('../models/hotel.model');
  
  // Get admin's hotels
  const adminHotels = await Hotel.find({ createdBy: adminId })
    .select('name address city images')
    .lean();
  
  const hotelIds = adminHotels.map(hotel => hotel._id);
  
  if (hotelIds.length === 0) {
    return {
      message: 'No hotels found for this admin',
      hotels: [],
      stats: {},
      bookings: []
    };
  }

  const today = new Date();
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const endOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  
  // Build query based on timeframe
  let query = { hotel: { $in: hotelIds } };
  
  if (timeframe === 'today') {
    query.$or = [
      { checkIn: { $gte: startOfToday, $lt: endOfToday } },
      { 
        checkIn: { $lte: startOfToday }, 
        checkOut: { $gt: startOfToday },
        status: 'confirmed'
      }
    ];
  } else if (timeframe === 'past') {
    query.checkOut = { $lt: startOfToday };
  }

  // Get bookings for the timeframe
  const bookings = await Booking.find(query)
    .populate('hotel', 'name')
    .populate('room', 'roomNumber roomType')
    .populate('user', 'name email phone')
    .sort({ checkIn: -1 })
    .limit(50); // Limit for dashboard view

  // Calculate comprehensive statistics
  const stats = {
    overview: {
      totalHotels: adminHotels.length,
      totalBookings: bookings.length,
      totalRevenue: bookings.reduce((sum, booking) => sum + booking.totalAmount, 0),
      averageBookingValue: bookings.length > 0 ? Math.round(bookings.reduce((sum, booking) => sum + booking.totalAmount, 0) / bookings.length) : 0
    },
    statusBreakdown: {
      pending: bookings.filter(b => b.status === 'pending').length,
      confirmed: bookings.filter(b => b.status === 'confirmed').length,
      cancelled: bookings.filter(b => b.status === 'cancelled').length,
      completed: bookings.filter(b => b.status === 'completed').length
    },
    hotelPerformance: {},
    roomTypeStats: {},
    recentActivity: bookings.slice(0, 10)
  };

  // Hotel performance stats
  adminHotels.forEach(hotel => {
    const hotelBookings = bookings.filter(b => b.hotel._id.toString() === hotel._id.toString());
    stats.hotelPerformance[hotel.name] = {
      bookings: hotelBookings.length,
      revenue: hotelBookings.reduce((sum, b) => sum + b.totalAmount, 0),
      occupancyRate: 0 // Can be calculated based on total rooms
    };
  });

  // Room type statistics
  bookings.forEach(booking => {
    const roomType = booking.room?.roomType || 'unknown';
    if (!stats.roomTypeStats[roomType]) {
      stats.roomTypeStats[roomType] = { count: 0, revenue: 0 };
    }
    stats.roomTypeStats[roomType].count++;
    stats.roomTypeStats[roomType].revenue += booking.totalAmount;
  });

  return {
    timeframe,
    hotels: adminHotels,
    stats,
    bookings: bookings.map(booking => ({
      _id: booking._id,
      hotel: booking.hotel?.name,
      room: `${booking.room?.roomType} - Room ${booking.room?.roomNumber}`,
      guest: {
        name: booking.user?.name,
        email: booking.user?.email,
        phone: booking.user?.phone
      },
      checkIn: booking.checkIn,
      checkOut: booking.checkOut,
      nights: booking.nights,
      guests: booking.guests,
      totalAmount: booking.totalAmount,
      status: booking.status,
      paymentStatus: booking.paymentStatus,
      createdAt: booking.createdAt
    }))
  };
};

module.exports = {
  createBooking,
  getUserBookings,
  getBookingById,
  updateBooking,
  getAllBookings,
  getUserBookingsSummary,
  cancelBooking,
  getCancellationPolicy,
  getAdminHotelBookings,
  getAdminBookingsDashboard
};





























