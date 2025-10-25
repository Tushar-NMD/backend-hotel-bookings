const Joi = require('joi');

const createBookingSchema = Joi.object({
  hotel: Joi.string().required(),
  room: Joi.string().required(),
  checkIn: Joi.date().greater('now').required(),
  checkOut: Joi.date().greater(Joi.ref('checkIn')).required(),
  guests: Joi.number().integer().min(1).max(10).required(),
  paymentMethod: Joi.string().valid('phonepe', 'googlepay', 'paytm', 'razorpay', 'demo').required(),
  specialRequests: Joi.string().max(500).allow('', null),
});

const updateBookingSchema = Joi.object({
  status: Joi.string().valid('pending', 'confirmed', 'cancelled', 'completed'),
  paymentStatus: Joi.string().valid('pending', 'paid', 'refunded'),
  specialRequests: Joi.string().max(500).allow('', null),
});

const cancelBookingSchema = Joi.object({
  reason: Joi.string().max(500).allow('', null),
});

module.exports = { createBookingSchema, updateBookingSchema, cancelBookingSchema };
