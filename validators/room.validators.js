const Joi = require('joi');

const createRoomSchema = Joi.object({
  hotel: Joi.string().required(),
  roomNumber: Joi.string().required(),
  roomType: Joi.string().valid('single', 'double', 'suite', 'deluxe').required(),
  price: Joi.number().min(0).required(),
  capacity: Joi.number().integer().min(1).max(10).required(),
  amenities: Joi.array().items(Joi.string()).default([]),
  availability: Joi.boolean().default(true),
});

const updateRoomSchema = Joi.object({
  roomNumber: Joi.string(),
  roomType: Joi.string().valid('single', 'double', 'suite', 'deluxe'),
  price: Joi.number().min(0),
  capacity: Joi.number().integer().min(1).max(10),
  amenities: Joi.array().items(Joi.string()),
  availability: Joi.boolean(),
});

module.exports = { createRoomSchema, updateRoomSchema };

// What this does:
// Validates room creation data
// Ensures room types are valid
// Validates capacity and price ranges