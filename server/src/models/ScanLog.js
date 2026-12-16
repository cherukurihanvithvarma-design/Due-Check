import mongoose from 'mongoose';

const scanLogSchema = new mongoose.Schema({
  scannedAt: { type: Date, default: Date.now },
  checked: { type: Number, required: true, min: 0 },
  flagged: { type: Number, required: true, min: 0 },
});

export const ScanLog = mongoose.model('ScanLog', scanLogSchema);
