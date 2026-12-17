import { formatDate, timeLeft } from './date.js';

const HOUR = 3_600_000;

const DAY = 24 * HOUR;

const clock = (time) => new Date(time).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

function dayName(time, now) {
  const days = Math.round((new Date(time).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / DAY);
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return new Date(time).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

/** A friendly countdown for something still ahead: the closer it is, the louder. */
function countdown(time, now) {
  const days = (new Date(time) - now) / DAY;
  const words = timeLeft(time, now).label;
  if (days < 1) return { emoji: '🔥', words, tone: 'hot' };
  if (days < 4) return { emoji: '⚡', words, tone: 'warm' };
  return { emoji: days < 15 ? '📅' : '🌱', words, tone: 'calm' };
}

/**
 * The flag on a dated mail: whether it is still live or has expired, judged by the time
 * written in the mail. `hint` is shown when the pointer rests on it.
 */
export function linkFlag(mail, now) {
  if (mail.done) return null;
  if (mail.meeting) return meetingFlag(mail.meeting, now);
  if (mail.deadline) return deadlineFlag(mail, now);
  return null;
}

function meetingFlag(meeting, now) {
  if (!meeting.at) {
    return { emoji: '🎥', label: 'Meeting link', hint: 'No time is written. Check the mail.', tone: 'calm' };
  }
  const starts = new Date(meeting.at).getTime();
  const ends = meeting.end ? new Date(meeting.end).getTime() : starts + HOUR;
  const slot = `${dayName(starts, now)}, ${clock(starts)}${meeting.end ? ` to ${clock(ends)}` : ''}`;

  if (now > ends) {
    return { emoji: '👻', label: `Expired (${slot})`, hint: 'This session is over', tone: 'gone', expired: true };
  }
  if (now >= starts) {
    return { emoji: '🔴', label: `Live till ${clock(ends)}, jump in`, hint: slot, tone: 'hot' };
  }
  const startsIn = timeLeft(meeting.at, now).label.replace(' left', '');
  return { emoji: '🎥', label: slot, hint: `Starts in ${startsIn}`, tone: countdown(meeting.at, now).tone };
}

function deadlineFlag({ deadline, link }, now) {
  const when = formatDate(deadline);
  const what = link ? 'Link' : 'Deadline';
  if (new Date(deadline).getTime() < now) {
    return { emoji: '👻', label: `${what} expired`, hint: `Closed ${when}`, tone: 'gone', expired: true };
  }
  const { emoji, words, tone } = countdown(deadline, now);
  return { emoji, label: words, hint: `${what} live until ${when}`, tone };
}

/** Opens the mail in Gmail: directly when it was scanned, otherwise by searching its title. */
export function gmailUrl({ gmailId, title }) {
  const place = gmailId ? `all/${encodeURIComponent(gmailId)}` : `search/${encodeURIComponent(`subject:(${title})`)}`;
  return `https://mail.google.com/mail/#${place}`;
}
