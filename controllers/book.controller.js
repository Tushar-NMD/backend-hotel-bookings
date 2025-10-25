const { createBookingSchema, updateBookingSchema, cancelBookingSchema } = require('../validators/booking.validators');
const {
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
} = require('../services/booking.services');
const { createPayment } = require('../services/payment.services');

// POST /api/bookings - Create a new booking with payment (user only)
const createBookingHandler = async (req, res, next) => {
  try {
    const { error, value } = createBookingSchema.validate(req.body, { abortEarly: false });
    if (error) {
      error.statusCode = 422;
      return next(error);
    }

    // Create booking first
    const booking = await createBooking({
      userId: req.user._id,
      hotelId: value.hotel,
      roomId: value.room,
      checkIn: value.checkIn,
      checkOut: value.checkOut,
      guests: value.guests,
      specialRequests: value.specialRequests,
    });

    // Create payment based on selected method
    const paymentData = {
      bookingId: booking._id,
      userId: req.user._id,
      amount: booking.totalAmount,
      userEmail: req.user.email,
      userName: req.user.name,
      userPhone: req.user.phone || '9999999999' // Default phone if not available
    };

    console.log('Creating payment with data:', paymentData);
    console.log('Payment method:', value.paymentMethod);

    const paymentResponse = await createPayment(value.paymentMethod, paymentData);

    console.log('Payment response:', paymentResponse);

    res.status(201).json({
      success: true,
      message: 'Booking created successfully. Complete payment to confirm.',
      data: {
        booking: booking,
        payment: paymentResponse
      }
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/bookings - Get user's bookings
const getUserBookingsHandler = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, status } = req.query;
    const result = await getUserBookings(req.user._id, { page, limit, status });

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/bookings/:id - Get single booking
const getBookingHandler = async (req, res, next) => {
  try {
    const { id } = req.params;
    const booking = await getBookingById(id, req.user._id);

    res.status(200).json({
      success: true,
      data: booking,
    });
  } catch (err) {
    next(err);
  }
};

// PUT /api/bookings/:id - Update booking (cancel)
const updateBookingHandler = async (req, res, next) => {
  try {
    const { error, value } = updateBookingSchema.validate(req.body, { abortEarly: false });
    if (error) {
      error.statusCode = 422;
      return next(error);
    }

    const { id } = req.params;
    const booking = await updateBooking(id, req.user._id, value);

    res.status(200).json({
      success: true,
      message: 'Booking updated successfully',
      data: booking,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/bookings/admin/all - Get all bookings (admin only)
const getAllBookingsHandler = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, status, userId } = req.query;
    const result = await getAllBookings({ page, limit, status, userId });

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/bookings/dashboard/summary - Get user's booking dashboard summary
const getUserBookingsSummaryHandler = async (req, res, next) => {
  try {
    const { timeframe = 'all' } = req.query; // all, upcoming, past, active
    const result = await getUserBookingsSummary(req.user._id, { timeframe });

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/bookings/:id/cancel - Cancel booking with refund logic
const cancelBookingHandler = async (req, res, next) => {
  try {
    const { error, value } = cancelBookingSchema.validate(req.body, { abortEarly: false });
    if (error) {
      error.statusCode = 422;
      return next(error);
    }

    const { id } = req.params;
    const result = await cancelBooking(id, req.user._id, { reason: value.reason });

    res.status(200).json({
      success: true,
      message: result.message,
      data: result.booking,
      refund: result.refund
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/bookings/:id/cancellation-policy - Get cancellation policy for booking
const getCancellationPolicyHandler = async (req, res, next) => {
  try {
    const { id } = req.params;
    const policy = await getCancellationPolicy(id, req.user._id);

    res.status(200).json({
      success: true,
      data: policy
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/bookings/admin/my-hotels - Get bookings for admin's hotels
const getAdminHotelBookingsHandler = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 10,
      status,
      timeframe = 'all', // all, today, past, upcoming, current
      hotelId,
      roomId
    } = req.query;

    const result = await getAdminHotelBookings(req.user._id, {
      page,
      limit,
      status,
      timeframe,
      hotelId,
      roomId
    });

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/bookings/admin/dashboard - Get admin bookings dashboard
const getAdminBookingsDashboardHandler = async (req, res, next) => {
  try {
    const { timeframe = 'today' } = req.query; // today, past, upcoming, all
    const result = await getAdminBookingsDashboard(req.user._id, { timeframe });

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createBookingHandler,
  getUserBookingsHandler,
  getUserBookingsSummaryHandler,
  getBookingHandler,
  updateBookingHandler,
  getCancellationPolicyHandler,
  cancelBookingHandler,
  getAllBookingsHandler,
  getAdminHotelBookingsHandler,
  getAdminBookingsDashboardHandler,
};
