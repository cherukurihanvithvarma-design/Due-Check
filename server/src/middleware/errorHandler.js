import { HttpError } from '../utils/httpError.js';

export function notFound(req, res, next) {
  next(new HttpError(404, `No route for ${req.method} ${req.path}`));
}

/** Turns every error into the same JSON shape: { error: { message, details? } } */
export function errorHandler(error, req, res, next) {
  const { status, message, details } = describe(error);
  if (status === 500) console.error(error);
  res.status(status).json({ error: { message, details } });
}

function describe(error) {
  if (error instanceof HttpError) return error;

  if (error.name === 'ValidationError') {
    const details = Object.fromEntries(
      Object.values(error.errors).map((item) => [
        item.path,
        item.name === 'CastError' ? `${item.path} is not valid` : item.message,
      ]),
    );
    return { status: 400, message: 'Please check the highlighted fields', details };
  }
  if (error.name === 'CastError') return { status: 400, message: `${error.path} is not valid` };
  // Two saves of the same record at the same moment.
  if (error.name === 'VersionError') return { status: 409, message: 'This changed while you were saving. Try again.' };
  if (error.code === 11000) return { status: 409, message: 'This record already exists' };
  if (error.type === 'entity.parse.failed') return { status: 400, message: 'The request is not valid JSON' };
  if (error.type === 'entity.too.large') return { status: 413, message: 'The request is too large' };

  return { status: 500, message: 'Something went wrong on the server' };
}
