const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

async function resolveUser(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
  if (!token) return { user: null, reason: 'missing' };
  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch (err) {
    return { user: null, reason: err.name === 'TokenExpiredError' ? 'expired' : 'invalid' };
  }
  const user = await User.findById(payload.id).select('+tokenVersion');
  if (!user) return { user: null, reason: 'invalid' };
  if (user.status !== 'active') return { user: null, reason: 'suspended' };
  if (user.tokenVersion !== payload.tv) return { user: null, reason: 'invalid' };
  return { user };
}

// Requires a valid session.
const protect = asyncHandler(async (req, res, next) => {
  const { user, reason } = await resolveUser(req);
  if (!user) {
    if (reason === 'suspended') throw new AppError('Your account has been suspended. Please contact the cafeteria.', 403, 'ACCOUNT_SUSPENDED');
    if (reason === 'expired') throw new AppError('Your session has expired. Please log in again.', 401, 'TOKEN_EXPIRED');
    throw new AppError('Please log in to continue.', 401, 'UNAUTHENTICATED');
  }
  req.user = user;
  next();
});

// Attaches req.user when a valid token is present, but never rejects.
const optionalAuth = asyncHandler(async (req, res, next) => {
  const { user } = await resolveUser(req);
  if (user) req.user = user;
  next();
});

const authorize = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(new AppError('You do not have permission to perform this action.', 403, 'FORBIDDEN'));
  }
  next();
};

module.exports = { protect, optionalAuth, authorize };
