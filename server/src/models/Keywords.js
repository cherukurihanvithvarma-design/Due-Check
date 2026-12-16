import mongoose from 'mongoose';

export const DEFAULT_WORDS = ['assignment', 'assessment', 'interview', 'deadline', 'shortlisted'];

const list = {
  type: [{ type: String, trim: true, lowercase: true, maxlength: 100 }],
  validate: [(items) => items.length <= 50, 'At most 50 entries are allowed'],
};

const keywordsSchema = new mongoose.Schema({
  _id: { type: String, default: 'pinned' }, // there is only ever one document
  words: { ...list, default: DEFAULT_WORDS },
  senders: { ...list, default: [] },
});

export const Keywords = mongoose.model('Keywords', keywordsSchema);
