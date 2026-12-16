// Read-only access to Gmail.
import { bodyText } from './body.js';
const BASE = 'https://gmail.googleapis.com/gmail/v1/users/me/messages';

export async function getToken(interactive) {
  const { token } = await chrome.identity.getAuthToken({ interactive });
  return token;
}

const MOST = 500; // one scan never reads more than this

/** Ids of the mail between two times, spam included. Newest first. */
export async function listIds(token, { after, before }, { extra = '', most = MOST } = {}) {
  const ids = [];
  let pageToken = '';
  do {
    const query = new URLSearchParams({
      q: `after:${after}${before ? ` before:${before}` : ''} -in:trash -in:sent -in:drafts ${extra}`,
      includeSpamTrash: 'true',
      maxResults: '100',
      ...(pageToken && { pageToken }),
    });
    const data = await call(`${BASE}?${query}`, token);
    ids.push(...(data.messages ?? []).map((message) => message.id));
    pageToken = data.nextPageToken;
  } while (pageToken && ids.length < most);

  return { ids: ids.slice(0, most), cut: Boolean(pageToken) };
}

/** The sender, subject and text of one message. Attachments are not downloaded. */
export async function getMessage(id, token) {
  const data = await call(`${BASE}/${id}?format=full`, token);
  const header = (name) =>
    data.payload.headers.find((h) => h.name.toLowerCase() === name)?.value ?? '';

  return {
    gmailId: id,
    sender: header('from') || 'Unknown sender',
    subject: header('subject') || '(no subject)',
    body: bodyText(data.payload) || data.snippet || '',
    receivedAt: new Date(Number(data.internalDate)).toISOString(),
  };
}

async function call(url, token) {
  let response;
  try {
    response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  } catch {
    throw new Error('Could not reach Gmail. Check your internet connection.');
  }
  if (response.status === 401) {
    await chrome.identity.removeCachedAuthToken({ token });
    throw new Error('Gmail sign-in expired. Connect again.');
  }
  if (!response.ok) throw new Error(`Gmail answered ${response.status}.`);
  return response.json();
}
