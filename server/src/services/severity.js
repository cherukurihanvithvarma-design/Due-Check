import { CATEGORIES } from './categories.js';
import { anyOf } from './phrases.js';
import { isJobBoard, isRecruiting, isUrgent } from './organisation.js';

const PRESSING = anyOf(
  ['mandatory', 'compulsory', 'urgent', 'immediately', 'last date', 'final (?:call|reminder)', 'without fail', 'strictly'],
  'both',
);

// Automated alerts, sign-in codes and adverts. They stay at the bottom unless you say otherwise.
const ROUTINE = anyOf([
  String.raw`\bviewed your profile`, // not "reviewed your profile"
  'new invitations?',
  'recently posted',
  'just posted',
  'you may know',
  'and \\d+ more jobs',
  'others? (?:are|is) hiring',
  'are hiring interns',
  'hired near you',
  '(?:verification|security|single-use) code',
  'security alert',
  'verify your email',
  'email id verification',
  'reset password',
  'terms of service',
  'policy reminder',
  'shared some google account',
  'memories from',
  '\\d+% off',
  'coupon',
  'best deal',
  'exclusive deal',
  'cyber (?:week|monday)',
  'black friday',
  'masterclass',
  'webinar',
]);

// Without a date, a mail is flagged only if its opening says something like this.
const NEEDS_YOU = anyOf([
  'shortlisted',
  'you (?:have been|are) selected',
  'interview',
  'offer letter',
  'job offer',
  'post[- ]offer',
  'hall ticket',
  'report (?:to|at) (?:the )?(?:venue|centre|center|campus|hall|office|lab)',
  'mandatory',
]);
const FRESH = 14 * 24 * 3_600_000; // older mail is no longer waited on
const URGENT_FOR = 3 * 24 * 3_600_000; // "immediately" means little after a few days
// Sales and webinars stay adverts even when they carry a joining link.
const PROMOTION = anyOf(['\\d+% off', 'coupon', 'black friday', 'cyber (?:week|monday)', 'masterclass', 'webinar']);
// Mail like this is never written off as routine, whatever else it mentions.
const ADMITS_YOU = /hall ticket|admit card/i; // looked for in the opening too
const NEVER_ROUTINE = /hall ticket|admit card|shortlisted|offer letter|interview invitation|mandatory|compulsory/i;
const CLEARLY_IMPORTANT = 0.3; // distance from the model's boundary

/** How serious a mail is right now, with the reasons. Worked out on each read, as time passes. */
export function severity(mail, now = new Date(), { related = { count: 0 }, score = 0 } = {}) {
  const { category, text, done, important, meeting } = mail;
  // A meeting you have to join counts as a deadline, if the mail gave no other.
  const deadline = mail.deadline ?? meeting?.at;
  if (done) return { level: 'done', reasons: [] };
  // Mail you said you were expecting goes to the top, whatever else it looks like.
  if (mail.expected) {
    if (deadline && new Date(deadline) < now) return { level: 'missed', reasons: ['The deadline has passed'] };
    return { level: 'high', reasons: [`You asked me to watch for ${mail.expected}`] };
  }
  if (important === false) return { level: 'low', reasons: ['You marked this as not important'] };

  // Adverts and alerts are set aside first, so that no rule below can raise them.
  const opening = `${mail.title} ${text?.slice(0, 400)}`;
  const advert = PROMOTION.test(mail.title ?? '') || (!meeting && ROUTINE.test(opening));
  if (important !== true && advert && !NEVER_ROUTINE.test(mail.title ?? '') && !ADMITS_YOU.test(opening)) {
    return { level: 'low', reasons: ['A routine alert, code or advert'] };
  }

  // A session is judged by when it ends. Today's goes to the top; this month's past ones stay in
  // view as expired, so a course with daily invites does not vanish after each class.
  if (!mail.deadline && meeting?.at) {
    const start = new Date(meeting.at);
    const end = meeting.end ? new Date(meeting.end) : new Date(start.getTime() + 3_600_000);
    if (end < now) {
      const thisMonth = start.getMonth() === now.getMonth() && start.getFullYear() === now.getFullYear();
      return { level: thisMonth ? 'medium' : 'missed', ended: true, reasons: ['The session is over and its link has expired'] };
    }
    if (start - now < 24 * 3_600_000) return { level: 'high', reasons: ['A session you still have to attend'] };
  }

  const unopened = mail.seen !== true && now - new Date(mail.receivedAt ?? mail.createdAt ?? now) < FRESH;
  // No date to count down to, so it goes straight to the top until you have opened it.
  const recent = now - new Date(mail.receivedAt ?? mail.createdAt ?? now) < URGENT_FOR;
  if (!deadline && unopened && recent && isUrgent(mail)) {
    return { level: 'high', urgent: true, reasons: ['Asks you to act right away, and is not opened yet'] };
  }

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

  // New mail about your candidature waits until you open it, and so does mail from a sender
  // you taught. Job boards write about everyone's jobs, so they do not count.
  const recruiting = unopened && isRecruiting(mail);
  const taughtSender = unopened && related.importantSender && !isJobBoard(mail);
  if (recruiting) reasons.push('About your application or a test, not opened yet');
  if (taughtSender) reasons.push('From a sender you taught me, not opened yet');
  const waiting = recruiting || taughtSender;
  if (waiting) points = Math.max(points, 2);

  // Being shortlisted or offered a job matters even after you have opened it.
  const needsYou = NEEDS_YOU.test(/unsubscribe/i.test(text ?? '') ? (mail.title ?? '') : opening);
  if (needsYou) points = Math.max(points, 2);

  // Being about jobs, or resembling mail you taught, is not enough by itself.
  const earned =
    deadline ||
    important ||
    waiting ||
    // A guessed kind on a scanned mail is too weak on its own; one you confirmed is not.
    (mail.confirmed !== false && CATEGORIES[category]?.weight === 2) ||
    needsYou;
  if (!earned) return { level: 'low', reasons };

  return { level: points >= 4 ? 'high' : points >= 2 ? 'medium' : 'low', reasons };
}
