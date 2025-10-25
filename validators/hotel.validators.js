const Joi = require('joi');

const createHotelSchema = Joi.object({
  name: Joi.string().min(2).max(120).required(),
  description: Joi.string().min(10).max(2000).required(),
  price: Joi.number().min(0).required(),
  availability: Joi.boolean().default(true),
  address: Joi.string().allow('', null),
  city: Joi.string().allow('', null),
  country: Joi.string().allow('', null),
});

module.exports = { createHotelSchema };


