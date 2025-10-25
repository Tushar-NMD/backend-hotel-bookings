const jwt = require('jsonwebtoken');
const User = require('../models/user.model');

const signToken = (userId, role) => {
  return jwt.sign({ userId, role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
};

const registerUser = async ({ name, email, password }) => {
  const existing = await User.findOne({ email });
  if (existing) {
    const err = new Error('Email already in use');
    err.statusCode = 409;
    throw err;
  }

  const user = await User.create({ name, email, password });
  const token = signToken(user._id, user.role);

  return { user, token };
};

const loginUser = async ({ email, password }) => {
  const user = await User.findOne({ email }).select('+password');
  if (!user) {
    const err = new Error('Invalid email or password');
    err.statusCode = 401;
    throw err;
  }

  const bcrypt = require('bcryptjs');
  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    const err = new Error('Invalid email or password');
    err.statusCode = 401;
    throw err;
  }

  // Remove password from output
  user.password = undefined;
  const token = signToken(user._id, user.role);
  return { user, token };
};

//create an admin user exlicitly
const createAdminUser = async ({ name, email, password}) => {
  const existing = await User.findOne({ email});
  if(existing) {
    const err = new Error('Email already in use');
    err.statusCode = 409;
    throw err;
  }
  const user = await User.create({ name, email, password, role: 'admin'});
  const token = signToken(user._id, user.role);
  return { user, token };
};

//Admin-only login (ensure role is admin)
const loginAdmin = async ({ email, password }) => {
  const user = await User.findOne({ email}).select(`+password`);
  if(!user){
    const err = new Error('Invalid email or password');
    err.statusCode = 401;
    throw err;
  }
  const bcrypt = require('bcryptjs');
  const isMatch = await bcrypt.compare(password, user.password);
  if(!isMatch) {
    const err = new Error('Invalid email or password');
    err.statusCode = 401;
    throw err;
  }
  if(user.role!== 'admin'){
    const err = new Error('Forbidden: not an admin');
    err.statusCode = 403;
    throw err;
  }
  user.password = undefined;
  const token = signToken(user._id, user.role);
  return {user, token};
};

module.exports = {
  registerUser,
  loginUser,
  createAdminUser,
  loginAdmin,
};
