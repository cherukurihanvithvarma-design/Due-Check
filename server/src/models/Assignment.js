import mongoose from 'mongoose';

export const STATUSES = ['todo', 'in_progress', 'submitted'];

const checklistItemSchema = new mongoose.Schema({
  text: { type: String, required: [true, 'Checklist items cannot be empty'], trim: true, maxlength: 500 },
  done: { type: Boolean, default: false },
});

const assignmentSchema = new mongoose.Schema(
  {
    company: { type: String, required: [true, 'Company is required'], trim: true, maxlength: 100 },
    role: { type: String, required: [true, 'Role is required'], trim: true, maxlength: 100 },
    deadline: { type: Date, required: [true, 'Deadline is required'] },
    status: { type: String, enum: STATUSES, default: 'todo' },
    link: {
      type: String,
      trim: true,
      default: '',
      maxlength: 500,
      // Only web links: the client renders this as a clickable link.
      match: [/^(https?:\/\/\S+)?$/i, 'Link must start with http:// or https://'],
    },
    notes: { type: String, trim: true, default: '', maxlength: 5000 },
    checklist: {
      type: [checklistItemSchema],
      validate: [
        { validator: (items) => items.every(Boolean), message: 'Checklist items cannot be empty' },
        { validator: (items) => items.length <= 100, message: 'A checklist can have at most 100 items' },
      ],
    },
  },
  { timestamps: true },
);

export const Assignment = mongoose.model('Assignment', assignmentSchema);
