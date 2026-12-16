import { formatDate } from './date.js';

const HOUR = 3_600_000;

/** The second flag on a mail: a meeting to join, or a link whose time has passed. */
export function linkFlag(mail, now) {
  const { meeting, deadline, link, done } = mail;
  if (done) return null;

  if (meeting) {
    if (!meeting.at) return { label: 'Meeting link, time not stated', expired: false };
    const starts = new Date(meeting.at).getTime();
    const when = formatDate(meeting.at);
    if (now > starts + HOUR) return { label: `Link expired, meeting was ${when}`, expired: true };
    return { label: now >= starts ? 'Meeting on now' : `Join meeting ${when}`, expired: false };
  }

  if (link && deadline && new Date(deadline).getTime() < now) {
    return { label: `Link expired ${formatDate(deadline)}`, expired: true };
  }
  return null;
}

/** Opens the mail in Gmail: directly when it was scanned, otherwise by searching its title. */
export function gmailUrl({ gmailId, title }) {
  const place = gmailId ? `all/${encodeURIComponent(gmailId)}` : `search/${encodeURIComponent(`subject:(${title})`)}`;
  return `https://mail.google.com/mail/#${place}`;
}
