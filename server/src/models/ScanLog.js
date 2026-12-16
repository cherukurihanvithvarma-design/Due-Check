import mongoose from 'mongoose';

const count = {
  type: Number,
  required: true,
  min: 0,
  validate: { validator: Number.isInteger, message: 'Counts must be whole numbers' },
};

const scanLogSchema = new mongoose.Schema({
  scannedAt: { type: Date, default: Date.now },
  checked: count,
  flagged: count,
});

scanLogSchema.path('flagged').validate(function (flagged) {
  return flagged <= this.checked;
}, 'Cannot flag more emails than were checked');

export const ScanLog = mongoose.model('ScanLog', scanLogSchema);
