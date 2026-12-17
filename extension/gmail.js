// Read-only access to Gmail.
import { bodyText } from './body.js';
const BASE = 'https://gmail.googleapis.com/gmail/v1/users/me/messages';
const USER = 'https://gmail.googleapis.com/gmail/v1/users/me';

export async function getToken(interactive) {
  try {
    const { token } = await chrome.identity.getAuthToken({ interactive });
    return token;
  } catch (error) {
    // At the button, Chrome's own reason is the useful one. An automatic check cannot ask you
    // to sign in, so it says what to do.
    if (interactive) throw error;
    throw new Error('Gmail is not connected. Open the Due Check popup and press Scan Gmail once.');
  }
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
      maxResults: '500',
      ...(pageToken && { pageToken }),
    });
    const data = await call(`${BASE}?${query}`, token);
    ids.push(...(data.messages ?? []).map((message) => message.id));
    pageToken = data.nextPageToken;
  } while (pageToken && ids.length < most);

  return { ids: ids.slice(0, most), cut: Boolean(pageToken) };
}

/** Gmail's marker for "now": later, it can say what changed since. */
export async function currentHistoryId(token) {
  return (await call(`${USER}/profile`, token)).historyId;
}

/**
 * Mail opened since `historyId`, without listing anything again. Null if Gmail no longer keeps
 * that far back (a week or so), when the unread list has to be read once more.
 */
export async function openedSince(token, historyId) {
  const opened = new Set();
  let pageToken = '';
  let latest = historyId;
  do {
    const query = new URLSearchParams({ startHistoryId: historyId, historyTypes: 'labelRemoved', maxResults: '500', ...(pageToken && { pageToken }) });
    let data;
    try {
      data = await call(`${USER}/history?${query}`, token);
    } catch (error) {
      if (error.status === 404) return null;
      throw error;
    }
    for (const { labelsRemoved = [] } of data.history ?? []) {
      for (const { message, labelIds } of labelsRemoved) if (labelIds.includes('UNREAD')) opened.add(message.id);
    }
    latest = data.historyId ?? latest;
    pageToken = data.nextPageToken;
  } while (pageToken);
  return { opened: [...opened], historyId: latest };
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
    // Already opened in Gmail, so it is not waited on. Unknown counts as not opened.
    opened: Array.isArray(data.labelIds) && !data.labelIds.includes('UNREAD'),
  };
}

// When Gmail says "too fast", wait and ask again. The waits grow, because a limit can last a minute.
const WAITS = [2000, 5000, 15000, 30000, 60000];
const TOO_FAST = /rate.?limit|quota|too many|resource_exhausted|limit exceeded/i;

// Gmail limits how much one person reads per minute. After it says "too fast" once, every later
// request waits a little first (longer each time, up to two seconds), so a long scan stays under it.
let pace = 0;
export const resetPace = () => { pace = 0; };
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Gmail says "too fast" in a few ways, in older and newer formats, so every clue is checked. */
function isTooFast(status, error) {
  if (status === 429) return true;
  const clues = [
    error?.message,
    error?.status,
    ...(error?.errors ?? []).map((item) => item.reason),
    ...(error?.details ?? []).map((item) => item.reason),
  ];
  return TOO_FAST.test(clues.filter(Boolean).join(' '));
}

async function call(url, token, tries = 0) {
  if (pace > 0) await pause(pace);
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
  if (response.ok) return response.json();

  // A 403 can mean "too many requests" or a real refusal. Gmail says which in the answer.
  const { error } = await response.json().catch(() => ({}));
  if (isTooFast(response.status, error)) {
    pace = Math.min(2000, pace ? pace * 2 : 300);
    if (tries < WAITS.length) {
      await pause(WAITS[tries]);
      return call(url, token, tries + 1);
    }
    throw Object.assign(
      new Error('Gmail says too many requests. Wait a few minutes and press Scan again; it carries on where it stopped.'),
      { status: response.status },
    );
  }
  const message = `Gmail answered ${response.status}${error?.message ? `: ${error.message}` : ''}`.slice(0, 160);
  throw Object.assign(new Error(message), { status: response.status });
}
