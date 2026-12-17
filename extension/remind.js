// Which mails deserve a reminder now. The more a mail resembles what you taught, the
// more often you hear about it as its deadline gets close.
const HOUR = 3_600_000;

export function dueReminders(mails, lastSent, now = Date.now()) {
  return mails.filter((mail) => {
    const when = mail.deadline ?? mail.meeting?.at;
    // Adverts, mail you marked not important and finished mail never remind you.
    if (mail.done || !when || !['high', 'medium'].includes(mail.severity?.level)) return false;
    const left = new Date(when).getTime() - now;
    if (left <= 0 || left > 48 * HOUR) return false;

    const every = mail.related.count >= 3 ? 3 : mail.related.count >= 1 ? 6 : 24;
    return now - (lastSent[mail._id] ?? 0) >= every * HOUR;
  });
}
