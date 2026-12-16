// What the popup says about the nearest deadline that can still be met.
export function describeNext(mails, now = Date.now()) {
  const next = mails
    .filter((mail) => !mail.done && mail.deadline && new Date(mail.deadline).getTime() > now)
    .sort((a, b) => new Date(a.deadline) - new Date(b.deadline))[0];
  if (!next) {
    return { countdown: '', urgency: '', title: 'Nothing due', detail: 'Paste a mail in the tracker to see it here.' };
  }

  const left = new Date(next.deadline).getTime() - now;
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
