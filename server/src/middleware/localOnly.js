import { HttpError } from '../utils/httpError.js';

// The API has no login, so it answers only requests addressed to this computer.
// This stops a website from reaching it by pointing its own domain name at 127.0.0.1.
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1']);

export function localOnly(req, res, next) {
  if (!LOCAL_HOSTS.has(req.hostname)) return next(new HttpError(403, 'This server only accepts local requests'));
  next();
}
