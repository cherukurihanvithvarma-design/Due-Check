import mongoose from 'mongoose';
import { HttpError } from '../utils/httpError.js';

/** Use with router.param so a badly formed id gets a 400 instead of a database error. */
export function validateId(req, res, next, value) {
  if (!mongoose.isValidObjectId(value)) return next(new HttpError(400, 'That id is not valid'));
  next();
}
