import { formatDate } from './date.js';

const HOUR = 3_600_000;

const DAY = 24 * HOUR;

const amount = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

/** A friendly countdown for something still ahead: the closer it is, the louder. */
function countdown(left) {
  if (left < DAY) return { emoji: '🔥', words: `${amount(Math.max(1, Math.floor(left / HOUR)), 'hour')} left`, tone: 'hot' };
  const days = Math.floor(left / DAY);
  if (days < 4) return { emoji: '⚡', words: `${amount(days, 'day')} left`, tone: 'warm' };
  if (days < 15) return { emoji: '📅', words: `${days} days to go`, tone: 'calm' };
  return { emoji: '🌱', words: `no rush, ${days} days`, tone: 'calm' };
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
    const { words, tone } = countdown(starts - now);
    return { emoji: '🎥', label: `Meeting, ${words}`, hint: `Join at ${when}`, tone };
  }

  if (!deadline) return null;
  const when = formatDate(deadline);
  const what = link ? 'Link' : 'Deadline';
  const left = new Date(deadline).getTime() - now;
  if (left < 0) return { emoji: '👻', label: `${what} expired`, hint: `Closed ${when}`, tone: 'gone', expired: true };
  const { emoji, words, tone } = countdown(left);
  return { emoji, label: `${words[0].toUpperCase()}${words.slice(1)}`, hint: `${what} live until ${when}`, tone };
}

/** Opens the mail in Gmail: directly when it was scanned, otherwise by searching its title. */
export function gmailUrl({ gmailId, title }) {
  const place = gmailId ? `all/${encodeURIComponent(gmailId)}` : `search/${encodeURIComponent(`subject:(${title})`)}`;
  return `https://mail.google.com/mail/#${place}`;
}
