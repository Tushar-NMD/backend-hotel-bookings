const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const dotenv = require('dotenv');


dotenv.config();


const connectDB = require('./config/db');
const errorHandler = require('./middleware/errorHandler');
const authRoutes = require('./routes/auth.routes');
// const userRoutes = require('../routes/user.routes');
const hotelRoutes = require('./routes/hotels.routes');
// const roomRoutes = require('../routes/room.routes');
const bookingRoutes = require('./routes/book.routes');
const paymentRoutes = require('./routes/payment.routes');

//mount routes in server for room
const roomRoutes = require('./routes/room.routes');
const app = express();

// Middlewares
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(cookieParser());
app.use(morgan('dev'));

// Routes
app.use('/api/auth', authRoutes);
// app.use('/api/users', userRoutes);
app.use('/api/hotels', hotelRoutes);
// app.use('/api/rooms', roomRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/payments', paymentRoutes);

//routes 
app.use('/api/rooms', roomRoutes);
// Error handler
app.use(errorHandler);

// Start

const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
});

