import { HttpError } from '../lib/errors.js';

// PostgreSQL error codes that mean "the request was wrong", not "the server broke".
function fromDatabase(err, method) {
  switch (err.code) {
    case '23505': return new HttpError(409, 'That name is already in use.');
    case '23503':
      return method === 'DELETE'
        ? new HttpError(409, 'This still has records linked to it. Move or delete those first.')
        : new HttpError(400, 'That wallet or category does not exist.');
    case '23514': return new HttpError(400, 'That value is not allowed.');
    case '22003': return new HttpError(400, 'That amount is too large.');
  }
}

export function notFound(req, res) {
  throw new HttpError(404, 'Not found.');
}

// Express recognises error handlers by their four arguments.
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  const known = err instanceof HttpError ? err : fromDatabase(err, req.method);
  if (known) return res.status(known.status).json({ error: known.message, fields: known.fields });
  if (err.status >= 400 && err.status < 500) return res.status(err.status).json({ error: 'The request could not be read.' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server. Try again.' });
}
