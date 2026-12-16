import { formatDate, timeLeft } from './date.js';

const HOUR = 3_600_000;

/**
 * The second flag on a dated mail: whether it is still live or has expired, judged by the
 * time written in the mail. `hint` is shown when the pointer rests on it.
 */
export function linkFlag(mail, now) {
  const { meeting, deadline, link, done } = mail;
  if (done) return null;

  if (meeting) {
    if (!meeting.at) return { label: 'Meeting link, time not stated', hint: 'Check the mail for the time', expired: false };
    const starts = new Date(meeting.at).getTime();
    const when = formatDate(meeting.at);
    if (now > starts + HOUR) return { label: `Link expired, meeting was ${when}`, hint: `Meeting time: ${when}`, expired: true };
    const label = now >= starts ? 'Live: meeting on now' : `Join meeting ${when}`;
    return { label, hint: `Meeting time: ${when}`, expired: false };
  }

  if (!deadline) return null;
  const when = formatDate(deadline);
  const what = link ? 'Link' : 'Deadline';
  return new Date(deadline).getTime() < now
    ? { label: `${what} expired ${when}`, hint: `Closed ${when}`, expired: true }
    : { label: `${what} live`, hint: `Open until ${when} (${timeLeft(deadline, now).label})`, expired: false };
}

/** Opens the mail in Gmail: directly when it was scanned, otherwise by searching its title. */
export function gmailUrl({ gmailId, title }) {
  const place = gmailId ? `all/${encodeURIComponent(gmailId)}` : `search/${encodeURIComponent(`subject:(${title})`)}`;
  return `https://mail.google.com/mail/#${place}`;
}
