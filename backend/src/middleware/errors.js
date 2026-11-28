const multer = require('multer');
const { ZodError } = require('zod');
const env = require('../config/env');

class AppError extends Error {
  constructor(status, message, details, code) {
    super(message);
    this.status = status;
    this.details = details;
    this.code = code;
  }
}

const badRequest = (message, details) => new AppError(400, message, details);
const unauthorized = (message = 'Please sign in to continue.') => new AppError(401, message);
const forbidden = (message = 'You do not have permission to do that.', code) => new AppError(403, message, undefined, code);
const notFound = (message = 'Not found.') => new AppError(404, message);
const conflict = (message) => new AppError(409, message);

function notFoundHandler(req, _res, next) {
  next(notFound(`No route for ${req.method} ${req.originalUrl}`));
}

// Postgres error codes worth turning into a 4xx instead of a 500.
const PG_ERRORS = {
  23505: [409, 'That already exists.'],
  23503: [400, 'A referenced record does not exist.'],
  23514: [400, 'A value is out of the allowed range.'],
  '22P02': [400, 'Invalid value.'],
};

// Every error leaves the API in one shape: { error: { message, code?, details? } }.
function errorHandler(err, _req, res, _next) {
  let status = err.status || 500;
  let message = err.message || 'Something went wrong.';
  let details = err.details;

  if (err instanceof ZodError) {
    status = 400;
    message = 'Please check the highlighted fields.';
    details = err.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
  } else if (PG_ERRORS[err.code]) {
    [status, message] = PG_ERRORS[err.code];
  } else if (err instanceof multer.MulterError) {
    status = 400;
    message = err.code === 'LIMIT_FILE_SIZE' ? 'Photo must be 2 MB or smaller.' : err.message;
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Malformed JSON body.';
  } else if (err.type === 'entity.too.large') {
    status = 413;
    message = 'Request body is too large.';
  }

  if (status >= 500) {
    if (!env.isTest) console.error(err);
    if (env.isProd) message = 'Something went wrong.';
  }

  const code = err instanceof AppError ? err.code : undefined;
  res.status(status).json({ error: { message, ...(code ? { code } : {}), ...(details ? { details } : {}) } });
}

module.exports = { AppError, badRequest, unauthorized, forbidden, notFound, conflict, notFoundHandler, errorHandler };
