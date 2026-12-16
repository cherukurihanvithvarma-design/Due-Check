import mongoose from 'mongoose';

export function connectDb(uri) {
  // Fail quickly with a clear error if MongoDB is not running.
  return mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
}
