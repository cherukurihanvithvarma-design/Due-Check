import { formatDate, timeLeft } from './date.js';

const HOUR = 3_600_000;

const DAY = 24 * HOUR;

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
  const { meeting, deadline, link, done } = mail;
  if (done) return null;

  if (meeting) {
    if (!meeting.at) return { emoji: '🎥', label: 'Meeting link', hint: 'No time is written. Check the mail.', tone: 'calm' };
    const starts = new Date(meeting.at).getTime();
    const when = formatDate(meeting.at);
    if (now > starts + HOUR) return { emoji: '👻', label: 'Meeting over', hint: `Link expired. It was ${when}.`, tone: 'gone', expired: true };
    if (now >= starts) return { emoji: '🔴', label: 'Live now, jump in', hint: `Started ${when}`, tone: 'hot' };
    const { words, tone } = countdown(meeting.at, now);
    return { emoji: '🎥', label: `Meeting, ${words}`, hint: `Join at ${when}`, tone };
  }

  if (!deadline) return null;
  const when = formatDate(deadline);
  const what = link ? 'Link' : 'Deadline';
  if (new Date(deadline).getTime() < now) return { emoji: '👻', label: `${what} expired`, hint: `Closed ${when}`, tone: 'gone', expired: true };
  const { emoji, words, tone } = countdown(deadline, now);
  return { emoji, label: words, hint: `${what} live until ${when}`, tone };
}

/** Opens the mail in Gmail: directly when it was scanned, otherwise by searching its title. */
export function gmailUrl({ gmailId, title }) {
  const place = gmailId ? `all/${encodeURIComponent(gmailId)}` : `search/${encodeURIComponent(`subject:(${title})`)}`;
  return `https://mail.google.com/mail/#${place}`;
}
