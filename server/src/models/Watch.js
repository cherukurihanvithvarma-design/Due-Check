import mongoose from 'mongoose';

const watchSchema = new mongoose.Schema(
  {
    sentence: { type: String, required: true, trim: true, maxlength: 300 },
    names: { type: [String], required: true },
    until: { type: Date, required: true },
  },
  { timestamps: true },
);

export const Watch = mongoose.model('Watch', watchSchema);
