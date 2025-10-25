// const { registerUser } = require('../services/auth.services');
const authService = require('../services/auth.services.js');
const { registerSchema, loginSchema, adminRegisterSchema, adminLoginSchema } = require('../validators/auth.validators');

const register = async (req, res, next) => {
  try {
    const { error, value } = registerSchema.validate(req.body, { abortEarly: false });
    if (error) {
      error.statusCode = 422;
      return next(error);
    }

    const { user, token } = await authService.registerUser(value);

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      data: { user, token },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { register };


const login = async (req, res, next) => {
  try {
    const { error, value } = loginSchema.validate(req.body, { abortEarly: false });
    if (error) {
      error.statusCode = 422;
      return next(error);
    }

    const { user, token } = await authService.loginUser(value);

    res.status(200).json({
      success: true,
      message: 'Logged in successfully',
      data: { user, token },
    });
  } catch (err) {
    next(err);
  }
};

//Post /api/auth/admin/register
const adminRegister = async (req, res, next) => {
  try{
    const { error, value } = adminRegisterSchema.validate(req.body, { abortEarly: false });
    if (error) { error.statusCode = 422; return next(error);}

    const { user, token } = await authService.createAdminUser(value);
    res.status(201).json({ success: true, message: 'Admin regeistered', data: { user, token }});

  } catch (err) { next(err); }
};

//Post /api/auth/admin/login
const adminLogin = async (req, res, next) => {
  try{
    const { error, value } = adminLoginSchema.validate(req.body, { abortEarly: false });
    if(error) { error.statusCode = 422; return next(error); }
    const { user, token } = await authService.loginAdmin(value);
    res.status(200).json({ success: true, message: 'Admin logged in', data: { user, token }});

  }catch (err) { next(err);}
};

//add to exports
module.exports = { register, login, adminRegister, adminLogin };

