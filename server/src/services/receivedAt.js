import { Mail } from '../models/Mail.js';

/** A Gmail message id starts with the time it arrived, in milliseconds. */
export function timeFromGmailId(id) {
  if (!/^[0-9a-f]{16}$/i.test(id ?? '')) return null;
  const date = new Date(Number(BigInt(`0x${id}`) >> 20n));
  return date.getFullYear() >= 2004 && date.getFullYear() < 2100 ? date : null;
}

/** Mails saved before the arrival time was recorded get it now, so dates can be searched. */
export async function fillReceivedAt() {
  const missing = await Mail.find({ receivedAt: null }, 'gmailId createdAt').lean();
  for (const { _id, gmailId, createdAt } of missing) {
    await Mail.updateOne({ _id }, { receivedAt: timeFromGmailId(gmailId) ?? createdAt }, { timestamps: false });
  }
  return missing.length;
}
