export const formatDate = (value) =>
  new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

/** <input type="datetime-local"> wants local time written as YYYY-MM-DDTHH:mm. */
export function toInputValue(value) {
  if (!value) return '';
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

/** Time left until the deadline, in words. */
export function timeLeft(deadline, now = Date.now()) {
  const difference = new Date(deadline).getTime() - now;
  const minutes = Math.floor(Math.abs(difference) / 60_000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);

  // Two units, getting finer as the time runs out.
  const seconds = Math.floor(Math.abs(difference) / 1000) % 60;
  let amount = `${minutes % 60}m ${seconds}s`;
  if (hours) amount = `${hours}h ${minutes % 60}m`;
  if (days) amount = `${days}d ${hours}h`;

  return {
    label: difference < 0 ? `Overdue by ${amount}` : `${amount} left`,
    urgency: difference < 0 ? 'overdue' : difference < 24 * 3_600_000 ? 'soon' : 'ok',
  };
}

/** Two "yyyy-mm-dd" days, both included, as the times the API expects. Null if neither is set. */
export function toRange(from, to) {
  const range = {};
  const start = new Date(`${from}T00:00`);
  const end = new Date(`${to}T00:00`);
  if (from && !Number.isNaN(start.getTime())) range.after = start.toISOString();
  if (to && !Number.isNaN(end.getTime())) {
    end.setDate(end.getDate() + 1);
    range.before = end.toISOString();
  }
  return range.after || range.before ? range : null;
}

/** When a mail arrived, the way an inbox shows it: the time today, otherwise the day. */
export function arrived(value, now = Date.now()) {
  const date = new Date(value);
  const today = new Date(now);
  if (date.toDateString() === today.toDateString()) return date.toLocaleTimeString(undefined, { timeStyle: 'short' });
  const year = date.getFullYear() === today.getFullYear() ? undefined : 'numeric';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year });
}
