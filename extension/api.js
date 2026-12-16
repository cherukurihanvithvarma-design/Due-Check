// Calls to the tracker API running on this computer.
const API = 'http://127.0.0.1:4000/api';

export async function getMails() {
  const response = await send('/mails');
  return response.json();
}

/** Sends a Gmail message to be read. Returns true if it is new and important. */
export async function ingestMail(mail) {
  const response = await send('/mails/ingest', mail, [409]); // 409: kept earlier
  if (response.status !== 201) return false;
  const { mail: saved } = await response.json();
  return ['high', 'medium'].includes(saved.severity.level);
}

/** Tells the tracker which recent mails are still unread, so the rest count as opened. */
export async function sendUnread(since, ids) {
  await send('/mails/unread', { since, ids });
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
