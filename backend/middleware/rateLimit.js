const rateLimit = require('express-rate-limit');

const make = (windowMs, max, message) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) =>
      res.status(429).json({ success: false, error: { code: 'RATE_LIMITED', message } }),
  });

// Sensitive auth routes: strict. Failed logins only count toward the limit.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) =>
    res.status(429).json({ success: false, error: { code: 'RATE_LIMITED', message: 'Too many failed login attempts. Please try again in 15 minutes.' } }),
});
const registerLimiter = make(60 * 60 * 1000, 20, 'Too many registration attempts. Please try again later.');
const apiLimiter = make(15 * 60 * 1000, 600, 'Too many requests. Please slow down.');

module.exports = { loginLimiter, registerLimiter, apiLimiter };
