// Calls to the tracker API running on this computer.
const API = 'http://127.0.0.1:4000/api';

/** `range` is in seconds, as the scan uses it. Without one, the most recent mail. */
export async function getMails(range) {
  const time = (seconds) => new Date(seconds * 1000).toISOString();
  const query = range ? `?${new URLSearchParams({ after: time(range.after), before: time(range.before) })}` : '';
  const response = await send(`/mails${query}`);
  return response.json();
}

/** True while a "tell me when this mail comes" sentence is still running. */
export async function hasActiveWatch() {
  const watches = await (await send('/watches')).json();
  return watches.some((watch) => new Date(watch.until) > new Date());
}

/** Sends a Gmail message to be read. Returns the saved mail if it is new and flagged. */
export async function ingestMail(mail) {
  const response = await send('/mails/ingest', mail, [409]); // 409: kept earlier
  if (response.status !== 201) return null;
  const { mail: saved } = await response.json();
  return ['high', 'medium'].includes(saved.severity.level) ? saved : null;
}

/** Tells the tracker which recent mails are still unread, so the rest count as opened. */
export async function sendUnread(since, ids) {
  await send('/mails/unread', { since, ids });
}

/** Tells the tracker which mails were opened in Gmail. */
export async function sendOpened(ids) {
  // The server takes up to 5,000 at a time, and "mark all as read" can be more.
  for (let start = 0; start < ids.length; start += 5000) await send('/mails/opened', { ids: ids.slice(start, start + 5000) });
}

async function send(path, body, alsoAllowed = []) {
  let response;
  try {
    response = await fetch(`${API}${path}`, {
      method: body ? 'POST' : 'GET',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('The tracker server is not running.');
  }
  if (!response.ok && !alsoAllowed.includes(response.status)) {
    throw new Error(`The tracker answered ${response.status}.`);
  }
  return response;
}
