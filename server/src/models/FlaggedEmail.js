import mongoose from 'mongoose';

// Deliberately small: a short preview only, never the whole email.
const flaggedEmailSchema = new mongoose.Schema(
  {
    gmailId: { type: String, required: true, unique: true, maxlength: 100 },
    sender: { type: String, required: true, trim: true, maxlength: 300 },
    subject: { type: String, trim: true, default: '(no subject)', maxlength: 500 },
    snippet: { type: String, default: '', maxlength: 200 },
    // Deadlines are counted from this. Gmail did not exist before 2004.
    receivedAt: { type: Date, default: Date.now, min: new Date('2004-04-01') },
    folder: { type: String, enum: ['inbox', 'spam'], default: 'inbox' },
    matchedWords: {
      type: [{ type: String, maxlength: 100 }],
      default: [],
      validate: { validator: (words) => words.length <= 100, message: 'Too many matched words' },
    },
    score: { type: Number, default: 0, min: 0, max: 1000 },
  },
  { timestamps: true },
);

export const FlaggedEmail = mongoose.model('FlaggedEmail', flaggedEmailSchema);
