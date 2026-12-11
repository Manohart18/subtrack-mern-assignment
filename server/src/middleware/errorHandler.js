import HttpError from '../utils/HttpError.js';

export function notFound(req, res, next) {
  next(new HttpError(404, `Route not found: ${req.method} ${req.path}`));
}

function fieldErrors(validationError) {
  return Object.fromEntries(
    Object.entries(validationError.errors).map(([field, error]) => [
      field,
      error.name === 'CastError' ? 'Enter a valid value' : error.message,
    ])
  );
}

// Express recognises error handlers by their four arguments, so `next` must stay.
export function errorHandler(err, req, res, next) {
  if (err.name === 'ValidationError') {
    return res.status(400).json({ message: 'Please fix the highlighted fields', errors: fieldErrors(err) });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Request body is not valid JSON' });
  }

  const status = err.status ?? 500;
  if (status >= 500) {
    console.error(err);
    return res.status(status).json({ message: 'Something went wrong on the server' });
  }
  res.status(status).json({ message: err.message });
}
