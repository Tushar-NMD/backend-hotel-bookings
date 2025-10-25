const mongoose = require('mongoose');

const imageSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, required: true },
  },
  { _id: false }
);


const hotelSchema = new mongoose.Schema(
  {

    name: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    availability: { type: Boolean, default: true },
    images: { type: [imageSchema], default: [] },
    address: { type: String },
    city: { type: String },
    country: { type: String },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'user', required: true },

  },
  
  { timestamps: true }
);

module.exports = mongoose.model('hotel', hotelSchema);


