const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'user', required: true },
    hotel: { type: mongoose.Schema.Types.ObjectId, ref: 'hotel', required: true },
    room: { type: mongoose.Schema.Types.ObjectId, ref: 'room', required: true },
    checkIn: { type: Date, required: true },
    checkOut: { type: Date, required: true },
    guests: { type: Number, required: true, min: 1, max: 10 },
    nights: { type: Number, required: true, min: 1 },
    pricePerNight: { type: Number, required: true, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    status: { 
      type: String, 
      enum: ['pending', 'confirmed', 'cancelled', 'completed'], 
      default: 'pending' 
    },
    
    paymentStatus: { 
      type: String, 
      enum: ['pending', 'paid', 'refunded'], 
      default: 'pending' 
    },
    specialRequests: { type: String, maxlength: 500 },
    
    // Cancellation fields
    cancelledAt: { type: Date },
    refundAmount: { type: Number, min: 0, default: 0 },
    cancellationFee: { type: Number, min: 0, default: 0 },
  },
  { timestamps: true }
);

// Index for efficient queries
bookingSchema.index({ user: 1, createdAt: -1 });
bookingSchema.index({ hotel: 1, checkIn: 1, checkOut: 1 });
bookingSchema.index({ room: 1, checkIn: 1, checkOut: 1 });

module.exports = mongoose.model('booking', bookingSchema);
