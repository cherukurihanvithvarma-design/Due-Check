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

  let amount = `${minutes % 60}m`;
  if (hours) amount = `${hours}h ${amount}`;
  if (days) amount = `${days}d ${hours}h`;

  return {
    label: difference < 0 ? `Overdue by ${amount}` : `${amount} left`,
    urgency: difference < 0 ? 'overdue' : difference < 24 * 3_600_000 ? 'soon' : 'ok',
  };
}
