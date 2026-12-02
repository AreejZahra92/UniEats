const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const mongoSanitize = require('express-mongo-sanitize');
const env = require('./config/env');
const routes = require('./routes');
const { apiLimiter } = require('./middleware/rateLimit');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const AppError = require('./utils/AppError');

const app = express();

app.set('trust proxy', 1); // Render sits behind a proxy; needed for correct client IPs in rate limiting
app.use(helmet());
app.use(
  cors({
    origin: (origin, cb) => {
      // Allow non-browser clients (no Origin header) and the configured frontend URL(s) only.
      if (!origin || env.clientUrls.includes(origin)) return cb(null, true);
      cb(new AppError('This origin is not allowed.', 403, 'CORS_BLOCKED'));
    },
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 600,
  })
);
if (!env.isProd) app.use(morgan('dev'));
app.use(express.json({ limit: '50kb' }));
app.use(mongoSanitize());
app.use('/api', apiLimiter, routes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
