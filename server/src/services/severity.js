import { CATEGORIES } from './categories.js';

const PRESSING = /\b(mandatory|compulsory|urgent|immediately|last date|final (?:call|reminder)|without fail|strictly)\b/i;

const CLEARLY_IMPORTANT = 0.3; // distance from the model's boundary

/** How serious a mail is right now, with the reasons. Worked out on each read, as time passes. */
export function severity(mail, now = new Date(), { related = { count: 0 }, score = 0 } = {}) {
  const { category, text, done, important, meeting } = mail;
  // A meeting you have to join counts as a deadline, if the mail gave no other.
  const deadline = mail.deadline ?? meeting?.at;
  if (done) return { level: 'done', reasons: [] };
  if (important === false) return { level: 'low', reasons: ['You marked this as not important'] };

  const reasons = [];
  let points = CATEGORIES[category]?.weight ?? 1; // your own kinds count as worth a look
  if (points === 2) reasons.push(`${category}: costly to miss`);

  if (deadline) {
    const hours = (new Date(deadline) - now) / 3_600_000;
    if (hours < 0) return { level: 'missed', reasons: [mail.deadline ? 'The deadline has passed' : 'The meeting time has passed'] };
    points += hours <= 48 ? 3 : hours <= 168 ? 2 : 1;
    if (hours <= 48) reasons.push('Due within two days');
    else if (hours <= 168) reasons.push('Due this week');
  }

  const pressing = text?.match(PRESSING)?.[0];
  if (pressing) {
    points += 1;
    reasons.push(`Says "${pressing.toLowerCase()}"`);
  }

  // Mail like what you taught counts for more, and more so the more often you taught it.
  if (related.count > 0) {
    points += related.count >= 3 ? 2 : 1;
    reasons.push(`Like ${related.count} ${related.count === 1 ? 'mail' : 'mails'} you taught me`);
  }

  // Your own mark, or the importance model, can raise a mail that has no deadline.
  if (important) {
    points = Math.max(points, 2);
    reasons.push('You marked this as important');
  } else if (score > CLEARLY_IMPORTANT) {
    points = Math.max(points, 2);
    reasons.push('Reads like mail that matters to you');
  }

  return { level: points >= 4 ? 'high' : points >= 2 ? 'medium' : 'low', reasons };
}
