import mongoose from 'mongoose';

// Deliberately small: a short preview only, never the whole email.
const flaggedEmailSchema = new mongoose.Schema(
  {
    gmailId: { type: String, required: true, unique: true, maxlength: 100 },
    sender: { type: String, required: true, trim: true, maxlength: 300 },
    subject: { type: String, trim: true, default: '(no subject)', maxlength: 500 },
    snippet: { type: String, default: '', maxlength: 200 },
    receivedAt: { type: Date, default: Date.now }, // deadlines are counted from this
    folder: { type: String, enum: ['inbox', 'spam'], default: 'inbox' },
    matchedWords: { type: [String], default: [] },
    score: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);

export const FlaggedEmail = mongoose.model('FlaggedEmail', flaggedEmailSchema);
