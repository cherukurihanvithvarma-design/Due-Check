import { CATEGORIES } from './categories.js';

const PRESSING = /\b(mandatory|compulsory|urgent|immediately|last date|final (?:call|reminder)|without fail|strictly)\b/i;

/** How serious a mail is right now, with the reasons. Worked out on each read, as time passes. */
export function severity({ deadline, category, text, done }, now = new Date()) {
  if (done) return { level: 'done', reasons: [] };

  const reasons = [];
  let points = CATEGORIES[category]?.weight ?? 1; // your own kinds count as worth a look
  if (points === 2) reasons.push(`${category}: costly to miss`);

  if (deadline) {
    const hours = (new Date(deadline) - now) / 3_600_000;
    if (hours < 0) return { level: 'missed', reasons: ['The deadline has passed'] };
    points += hours <= 48 ? 3 : hours <= 168 ? 2 : 1;
    if (hours <= 48) reasons.push('Due within two days');
    else if (hours <= 168) reasons.push('Due this week');
  }

  const pressing = text?.match(PRESSING)?.[0];
  if (pressing) {
    points += 1;
    reasons.push(`Says "${pressing.toLowerCase()}"`);
  }

  return { level: points >= 4 ? 'high' : points >= 2 ? 'medium' : 'low', reasons };
}
