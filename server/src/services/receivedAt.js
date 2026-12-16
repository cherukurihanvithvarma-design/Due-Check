import { Mail } from '../models/Mail.js';
import { findDeadline } from './emailParser.js';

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

/** Reads saved scanned mail again, so a better date reader also corrects older mail. */
export async function repairDeadlines() {
  // Mail you saved or edited keeps the date you gave it.
  const scanned = await Mail.find(
    { source: 'scanned', confirmed: { $ne: true }, receivedAt: { $ne: null } },
    'text deadline receivedAt',
  ).lean();
  for (const { _id, text, deadline, receivedAt } of scanned) {
    const read = findDeadline(text, receivedAt);
    if ((read ? new Date(read).getTime() : null) !== (deadline?.getTime() ?? null)) {
      await Mail.updateOne({ _id }, { deadline: read }, { timestamps: false });
    }
  }
}
