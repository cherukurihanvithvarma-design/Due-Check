import mongoose from 'mongoose';

const checklistItemSchema = new mongoose.Schema({
  text: { type: String, required: [true, 'Checklist items cannot be empty'], trim: true, maxlength: 500 },
  done: { type: Boolean, default: false },
});

const mailSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'Title is required'], trim: true, maxlength: 200 },
    from: { type: String, trim: true, default: '', maxlength: 200 },
    address: { type: String, trim: true, lowercase: true, default: '', maxlength: 200 },
    // Taught by pasting, or picked up by the Gmail scan.
    source: { type: String, enum: ['taught', 'scanned'], default: 'taught' },
    text: { type: String, required: [true, 'The mail text is required'], maxlength: 20000 },
    // One of the built-in kinds, or a name you typed yourself.
    category: { type: String, trim: true, default: 'Other', maxlength: 40 },
    deadline: { type: Date, default: null },
    link: {
      type: String,
      trim: true,
      default: '',
      maxlength: 1000,
      // Only web links: the client renders this as a clickable link.
      match: [/^(https?:\/\/\S+)?$/i, 'Link must start with http:// or https://'],
    },
    checklist: {
      type: [checklistItemSchema],
      validate: [
        { validator: (items) => items.every(Boolean), message: 'Checklist items cannot be empty' },
        { validator: (items) => items.length <= 100, message: 'A checklist can have at most 100 items' },
      ],
    },
    done: { type: Boolean, default: false },
    // Your own call, when you have made one. It also trains the importance model.
    important: { type: Boolean, default: null },
    // True once you have saved or edited it yourself. Only these mails teach the classifier.
    confirmed: { type: Boolean, default: false },
    gmailId: { type: String, maxlength: 100 },
    // Opened, here or in Gmail.
    seen: { type: Boolean, default: false },
    // When the mail arrived, so words like "tomorrow" mean the right day.
    receivedAt: { type: Date },
  },
  { timestamps: true },
);

// The same Gmail message is stored once. Pasted mails have no gmailId.
mailSchema.index({ gmailId: 1 }, { unique: true, partialFilterExpression: { gmailId: { $type: 'string' } } });

export const Mail = mongoose.model('Mail', mailSchema);
