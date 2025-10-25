const express = require('express');
const { register, login, adminRegister, adminLogin } = require('../controllers/auth.controller');

const router = express.Router(); // use Express router

// User routes
router.post('/register', register);
router.post('/login', login);

// Admin routes
router.post('/admin/register', adminRegister);
router.post('/admin/login', adminLogin);

module.exports = router;
