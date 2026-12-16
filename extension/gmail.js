// Read-only access to Gmail.
const BASE = 'https://gmail.googleapis.com/gmail/v1/users/me/messages';

export async function getToken(interactive) {
  const { token } = await chrome.identity.getAuthToken({ interactive });
  return token;
}

/** Ids of the last week's mail, spam included. */
export async function listRecentIds(token) {
  const query = new URLSearchParams({
    q: 'newer_than:7d -in:trash -in:sent -in:drafts',
    includeSpamTrash: 'true',
    maxResults: '100',
  });
  const data = await call(`${BASE}?${query}`, token);
  return (data.messages ?? []).map((message) => message.id);
}

/** Headers and a short preview only. The message body is never requested. */
export async function getSummary(id, token) {
  const data = await call(`${BASE}/${id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject`, token);
  const header = (name) =>
    data.payload.headers.find((h) => h.name.toLowerCase() === name)?.value ?? '';

  return {
    gmailId: id,
    sender: header('from') || 'Unknown sender',
    subject: header('subject') || '(no subject)',
    snippet: (data.snippet ?? '').slice(0, 200),
    receivedAt: new Date(Number(data.internalDate)).toISOString(),
    folder: data.labelIds?.includes('SPAM') ? 'spam' : 'inbox',
  };
}

async function call(url, token) {
  const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (response.status === 401) {
    await chrome.identity.removeCachedAuthToken({ token });
    throw new Error('Gmail sign-in expired. Connect again.');
  }
  if (!response.ok) throw new Error(`Gmail answered ${response.status}.`);
  return response.json();
}
