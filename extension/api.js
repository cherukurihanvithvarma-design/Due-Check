// Calls to the tracker API running on this computer.
const API = 'http://127.0.0.1:4000/api';

export async function getKeywords() {
  const response = await send('/keywords');
  return response.json();
}

export async function getAssignments() {
  const response = await send('/assignments');
  return response.json();
}

/** Returns true when the email was new. */
export async function saveFlagged(email) {
  const response = await send('/flagged', email, [409]);
  return response.status === 201;
}

export const saveScanLog = (log) => send('/scan-logs', log);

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
