const errorHandler = (err, req, res, next) => {
    const status = err.statusCode || 500;
    const message =
      err.details?.map(d => d.message).join(', ') ||
      err.message ||
      'Internal server error';
  
    res.status(status).json({
      success: false,
      message,
      stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
    });
  };
  
  module.exports = errorHandler;

  