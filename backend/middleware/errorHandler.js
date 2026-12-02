const multer = require('multer');
const env = require('../config/env');
const AppError = require('../utils/AppError');

const notFound = (req, res, next) => next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'NOT_FOUND'));

const duplicateMessage = (err) => {
  const field = Object.keys(err.keyPattern || err.keyValue || {})[0];
  const map = {
    email: 'An account with this email already exists.',
    studentId: 'This Student ID is already registered.',
    name: 'This name is already in use.',
    orderNumber: 'Could not generate a unique order number. Please try again.',
    idempotencyKey: 'This order was already submitted.',
  };
  return map[field] || 'A record with these details already exists.';
};

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  let status = err.statusCode || 500;
  let code = err.code && typeof err.code === 'string' ? err.code : 'SERVER_ERROR';
  let message = err.message;
  let details = err.details;

  if (err instanceof multer.MulterError) {
    status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    code = 'UPLOAD_ERROR';
    message = err.code === 'LIMIT_FILE_SIZE' ? 'Image is too large. Maximum size is 2 MB.' : 'Invalid upload.';
  } else if (err.name === 'ValidationError' && err.errors) {
    status = 422;
    code = 'VALIDATION_ERROR';
    details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    message = details[0].message;
  } else if (err.name === 'CastError') {
    status = 400;
    code = 'INVALID_ID';
    message = 'Invalid ID or value.';
  } else if (err.code === 11000) {
    status = 409;
    code = 'DUPLICATE';
    message = duplicateMessage(err);
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    code = 'BAD_JSON';
    message = 'Invalid JSON in request body.';
  } else if (!err.isOperational) {
    status = 500;
    code = 'SERVER_ERROR';
    console.error(err);
    message = env.isProd ? 'Something went wrong. Please try again.' : err.message;
  }

  res.status(status).json({ success: false, error: { code, message, ...(details && { details }) } });
};

module.exports = { notFound, errorHandler };
