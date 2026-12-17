const IMPORTANT = ['high', 'medium'];

/** When a mail needs you: the start of its meeting, or else its deadline. */
const dueTime = (mail) => mail.meeting?.at ?? mail.deadline;

// What the popup says about the nearest time that can still be met. Adverts and mail marked
// "not important" are left out, the same as in the tracker.
export function describeNext(mails, now = Date.now()) {
  const worthIt = (mail) => !mail.severity || IMPORTANT.includes(mail.severity.level);
  const next = mails
    .filter((mail) => !mail.done && worthIt(mail) && dueTime(mail) && new Date(dueTime(mail)).getTime() > now)
    .sort((a, b) => new Date(dueTime(a)) - new Date(dueTime(b)))[0];
  if (!next) {
    return { countdown: '', urgency: '', title: 'Nothing due', detail: 'Paste a mail in the tracker to see it here.' };
  }

  const left = new Date(dueTime(next)).getTime() - now;
  const minutes = Math.floor(left / 60_000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const time = days > 0 ? `${days}d ${hours}h` : hours > 0 ? `${hours}h ${minutes % 60}m` : `${minutes}m`;

  return {
    countdown: `${time} left`,
    urgency: left < 86_400_000 ? 'soon' : '',
    title: next.title,
    detail: next.from,
  };
}
