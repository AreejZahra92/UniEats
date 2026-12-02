const mongoose = require('mongoose');
const AppError = require('../utils/AppError');

// validate(zodSchema, 'body' | 'query') - replaces the input with the parsed (trimmed, coerced) value.
const validate = (schema, source = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    const details = result.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    return next(new AppError(details[0]?.message || 'Invalid input.', 422, 'VALIDATION_ERROR', details));
  }
  if (source === 'query') {
    Object.keys(req.query).forEach((k) => delete req.query[k]);
    Object.assign(req.query, result.data);
  } else {
    req[source] = result.data;
  }
  next();
};

const validateObjectId = (...params) => (req, res, next) => {
  for (const p of params) {
    if (!mongoose.isValidObjectId(req.params[p])) {
      return next(new AppError('Invalid ID.', 400, 'INVALID_ID'));
    }
  }
  next();
};

module.exports = { validate, validateObjectId };
