// Which stretch of mail a scan covers. Times are in seconds, as Gmail searches expect.
const seconds = (date) => Math.floor(date.getTime() / 1000);
const HOUR = 3600;

/** A "yyyy-mm-dd" or "yyyy-mm" value from a date picker, as local midnight. */
function parse(value) {
  const [year, month, day = 1] = String(value ?? '').split('-').map(Number);
  return year && month ? new Date(year, month - 1, day) : null;
}

/**
 * `choice` is { type: 'new' }, { type: 'month', month } or { type: 'dates', from, to }.
 * `lastScan` is when the newest mail was last checked. Returns { after, before? }.
 */
export function scanRange(choice, lastScan, now = new Date()) {
  if (choice.type === 'new') {
    // The first time, only this month. After that, only what arrived since the last scan.
    // The hour of overlap catches mail that reached Gmail late; seen mail is skipped anyway.
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    return { after: lastScan ? lastScan - HOUR : seconds(monthStart) };
  }

  if (choice.type === 'month') {
    const start = parse(choice.month);
    if (!start) throw new Error('Pick a month.');
    if (start > now) throw new Error('That month has not started yet.');
    return { after: seconds(start), before: seconds(new Date(start.getFullYear(), start.getMonth() + 1, 1)) };
  }

  const from = parse(choice.from);
  const to = parse(choice.to);
  if (!from || !to) throw new Error('Pick both dates.');
  if (from > to) throw new Error('The first date is after the last one.');
  if (from > now) throw new Error('The first date is in the future.');
  to.setDate(to.getDate() + 1); // include the whole of the last day
  return { after: seconds(from), before: seconds(to) };
}
