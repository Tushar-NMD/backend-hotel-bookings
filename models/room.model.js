const mongoose = require('mongoose');

const roomSchema = new mongoose.Schema(
  {
    hotel: { type: mongoose.Schema.Types.ObjectId, ref: 'hotel', required: true },
    roomNumber: { type: String, required: true },
    roomType: { 
      type: String, 
      enum: ['single', 'double', 'suite', 'deluxe'], 
      required: true 
      
    },
    price: { type: Number, required: true, min: 0 },
    capacity: { type: Number, required: true, min: 1, max: 10 },
    amenities: [{ type: String }], // ['wifi', 'ac', 'tv', 'balcony']
    images: [{ 
      url: { type: String, required: true },
      publicId: { type: String, required: true }
    }],
    availability: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'user', required: true },
  },
  { timestamps: true }
);

// Index for efficient queries
roomSchema.index({ hotel: 1, availability: 1 });
roomSchema.index({ hotel: 1, roomType: 1 });

module.exports = mongoose.model('room', roomSchema);