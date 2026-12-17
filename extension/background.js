import { getMails, hasActiveWatch, ingestMail, sendOpened, sendUnread } from './api.js';
import { dueReminders } from './remind.js';
import { currentHistoryId, getMessage, getToken, listIds, openedSince, resetPace } from './gmail.js';
import { scanRange } from './range.js';

const APP = 'http://localhost:5173';
const MENU_ID = 'send-to-tracker';
const ALARM = 'scan-mail';
const REMIND = 'remind';
const SCAN_EVERY = 1; // minutes; a check lists only new mail, so it is cheap
const GIVE_UP_AFTER = 3; // scans that could not read the same mail
const WATCH_CHECK = 'check-watch';
// Trouble with the connection, not with one mail: stop, and count nothing against any mail.
const CONNECTION = /not running|could not reach|sign-in|not connected|rate limit|too many|quota|daily limit|gmail answered (?:5\d\d|429)/i;
const GIVE_UP_ON_SCAN = 10; // failures in a row, before any mail got through

// Reminders do not need Gmail access, so they start as soon as the extension does.
const startReminders = () => {
  chrome.alarms.create(REMIND, { delayInMinutes: 1, periodInMinutes: 30 });
  // A watch added in the app starts the checks within five minutes.
  chrome.alarms.create(WATCH_CHECK, { delayInMinutes: 1, periodInMinutes: 5 });
};
chrome.runtime.onInstalled.addListener(startReminders);
chrome.runtime.onStartup.addListener(startReminders);
// Once you have scanned, checking carries on by itself, also after Chrome restarts or the
// extension is reloaded.
// A running watch ("I will get a mail from...") also starts the checks, so it never waits for
// a manual scan.
const resumeScans = async () => {
  if (await chrome.alarms.get(ALARM)) return;
  const { lastScan } = await chrome.storage.local.get('lastScan');
  const watching = await hasActiveWatch().catch(() => false);
  if (lastScan || watching) chrome.alarms.create(ALARM, { delayInMinutes: 1, periodInMinutes: SCAN_EVERY });
};
chrome.runtime.onInstalled.addListener(resumeScans);
chrome.runtime.onStartup.addListener(resumeScans);

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({ id: MENU_ID, title: 'Send to Due Check', contexts: ['selection'] });
});

// Selected text opens the app with the mail already read. It works without any Gmail setup.
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== MENU_ID) return;

  // info.selectionText loses line breaks, which the checklist parser needs.
  let text = info.selectionText;
  try {
    const [frame] = await chrome.scripting.executeScript({
      target: { tabId: tab.id, frameIds: [info.frameId ?? 0] },
      func: () => window.getSelection().toString(),
    });
    text = frame.result || text;
  } catch {
    // Some pages do not allow scripts. Keep the plain selection.
  }

  // Text after the # stays in the browser and is not sent to any server.
  chrome.tabs.create({ url: `${APP}/teach#email=${encodeURIComponent(text.slice(0, 20000))}` });
});

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (message.type !== 'scan') return false;

  scan(true, message.choice)
    .then((result) => reply({ result }))
    .catch((error) => reply({ error: error.message }));
  return true; // the reply comes later
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM) scan(false, { type: 'new' }).catch(showFailure);
  if (alarm.name === REMIND) remind().catch((error) => console.warn(error.message));
  if (alarm.name === WATCH_CHECK) resumeScans();
});

chrome.notifications.onClicked.addListener(() => chrome.tabs.create({ url: APP }));

async function remind() {
  const { reminded = {} } = await chrome.storage.local.get('reminded');
  for (const mail of dueReminders(await getMails(), reminded)) {
    const hours = Math.max(1, Math.round((new Date(mail.deadline ?? mail.meeting.at) - Date.now()) / 3_600_000));
    chrome.notifications.create(mail._id, {
      type: 'basic',
      iconUrl: 'icon.png',
      title: mail.deadline ? `Due in ${hours}h` : `Meeting in ${hours}h`,
      message: mail.title,
    });
    reminded[mail._id] = Date.now();
  }
  await chrome.storage.local.set({ reminded });
}

function slotOf({ meeting }) {
  if (!meeting?.at) return '';
  const time = (value) => new Date(value).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' });
  return `Join ${time(meeting.at)}${meeting.end ? ` to ${time(meeting.end)}` : ''}`;
}

/** Says who wrote and about what, so you know whether to look now. */
function notify(flagged) {
  // An urgent one is named first and stays on screen until you close it.
  const [first] = [...flagged].sort((a, b) => Number(Boolean(b.severity.urgent)) - Number(Boolean(a.severity.urgent)));
  const urgent = Boolean(first.severity.urgent);
  const one = flagged.length === 1;
  const sender = first.from || first.category;

  let title = `${flagged.length} new mails need you`;
  if (urgent) title = `Act now: ${sender}`;
  else if (one) title = `${first.expected ? 'The mail you expected' : 'Flagged'}: ${sender}`;

  const message = one || urgent
    ? [first.title, slotOf(first)].filter(Boolean).join('\n')
    : flagged.slice(0, 3).map((mail) => `${mail.from}: ${mail.title}`).join('\n');

  chrome.notifications.create({ type: 'basic', iconUrl: 'icon.png', title, message, requireInteraction: urgent });
}

/** An automatic scan has no popup to report to, so a failure is marked on the icon. */
async function showFailure(error) {
  if (running && error.message === 'A scan is already running.') return;
  await chrome.storage.local.set({ lastError: error.message });
  await chrome.action.setBadgeText({ text: '!' });
}

async function clearFailure() {
  await chrome.storage.local.remove('lastError');
  await chrome.action.setBadgeText({ text: '' });
}

// One scan at a time, so the timer and the button never read the same mail twice.
let running = null;

function scan(interactive, choice) {
  if (running) return Promise.reject(new Error('A scan is already running.'));
  running = readMail(interactive, choice).finally(() => (running = null));
  return running;
}

/** Opens the app on the chosen days and says how much of that mail matters. */
async function reportPeriod(range, counts) {
  const mails = await getMails(range);
  // The same mails and count the page shows: finished mail is left out.
  const listed = mails.filter((mail) => mail.severity.level !== 'done');
  const isOpen = (mail) => ['high', 'medium'].includes(mail.severity.level);
  const important = listed.filter((mail) => mail.mattered || isOpen(mail));
  const open = important.filter(isOpen);

  const day = (seconds) => new Date(seconds * 1000).toLocaleDateString('en-CA'); // yyyy-mm-dd
  // The page opens in the tab you were using, so the browser's back arrow returns you to it.
  // A tab opened fresh has no history to go back to.
  const url = `${APP}/?from=${day(range.after)}&to=${day(range.before - 1)}`;
  const [current] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (current?.id !== undefined) await chrome.tabs.update(current.id, { url });
  else await chrome.tabs.create({ url });
  // Opening the tab closes the popup, so the answer is also a notification.
  const names = open.slice(0, 3).map((mail) => mail.title).join(', ');
  const stillOpen = open.length === 0 ? 'None of them is still open.' : `Still open: ${names}`;
  chrome.notifications.create({
    type: 'basic',
    iconUrl: 'icon.png',
    title: `${important.length} important of ${listed.length} mails in these dates`,
    message: stillOpen,
  });
  return { ...counts, total: listed.length, important: important.length };
}

/**
 * Notes which mail you have opened in Gmail. After the first time, Gmail is asked only what
 * changed since the last check, so nothing is listed again.
 */
async function syncUnread(token) {
  const { historyId } = await chrome.storage.local.get('historyId');
  if (historyId) {
    const changes = await openedSince(token, historyId);
    if (changes) {
      if (changes.opened.length > 0) await sendOpened(changes.opened);
      await chrome.storage.local.set({ historyId: changes.historyId });
      return;
    }
  }

  // The first time, or when Gmail has forgotten that far back: read the unread list once.
  const marker = await currentHistoryId(token); // taken first, so changes during the read count
  const after = Math.floor(Date.now() / 1000) - 30 * 86_400;
  const unread = await listIds(token, { after }, { extra: 'is:unread', most: 10000 });
  // With an incomplete list, unread mail would be mistaken for opened mail, so it is not used.
  // The marker is kept anyway, so later checks are still small.
  if (!unread.cut) await sendUnread(new Date(after * 1000).toISOString(), unread.ids);
  await chrome.storage.local.set({ historyId: marker });
}

// Raise this when mail should be read once more, for example after reading it better.
const READER_VERSION = 2;

async function forgetOlderReads() {
  const { readerVersion } = await chrome.storage.local.get('readerVersion');
  if (readerVersion === READER_VERSION) return;
  await chrome.storage.local.remove(['seenIds', 'lastScan']);
  await chrome.storage.local.set({ readerVersion: READER_VERSION });
}

async function readMail(interactive, choice) {
  await forgetOlderReads();
  const { seenIds = [], lastScan, attempts = {} } = await chrome.storage.local.get(['seenIds', 'lastScan', 'attempts']);
  const startedAt = Math.floor(Date.now() / 1000);
  // An automatic check with no earlier scan (started by a watch) looks only at the last day,
  // so it never alerts on a month of old mail.
  const range = !interactive && !lastScan && choice.type === 'new' ? { after: startedAt - 86_400 } : scanRange(choice, lastScan);
  const token = await getToken(interactive);
  resetPace(); // each scan starts at full speed

  const seen = new Set(seenIds);
  // New mail is followed up to 3,000, so a busy gap is not left half read. A chosen month or
  // range stays at 500, to keep one click short.
  const { ids, cut } = await listIds(token, range, choice.type === 'new' ? { most: 3000 } : {});
  // Mail checked before is not downloaded again, and deleted mail does not come back.
  const fresh = ids.filter((id) => !seen.has(id));
  const flagged = [];
  const unreadable = [];

  try {
    for (const [index, id] of fresh.entries()) {
      // The popup shows this, also when it is closed and opened again.
      await chrome.storage.local.set({ progress: { done: index, total: fresh.length } });
      try {
        const { gmailId, sender, subject, body, receivedAt, opened } = await getMessage(id, token);
        const from = sender.replace(/\s*<[^>]*>/, '').replaceAll('"', '');
        const address = sender.match(/<([^>]+)>/)?.[1] ?? sender;
        const mail = await ingestMail({ gmailId, from, address, text: `Subject: ${subject}\n${body}`, receivedAt, opened });
        if (mail) flagged.push(mail);
        seen.add(id);
        delete attempts[id];
      } catch (error) {
        // Trouble with the connection stops the scan. A mail that cannot be read is left for
        // next time, and the scan goes on to the rest.
        if (CONNECTION.test(error.message)) throw error;
        unreadable.push(id);
        // Ten failures before a single success means something is wrong, not the mail.
        if (unreadable.length >= GIVE_UP_ON_SCAN && unreadable.length === index + 1) {
          throw new Error('The tracker or Gmail is not answering properly. Trying again soon.');
        }
      }
    }
  } finally {
    // Mail found before a scan stopped still gets its alert.
    if (choice.type === 'new' && flagged.length > 0) notify(flagged);
    await chrome.storage.local.remove('progress');
    // Saved even if the scan stops half way, so the next one carries on from there.
    await chrome.storage.local.set({ seenIds: [...seen].slice(-5000) });
  }

  // A mail is given up after a few tries, but only when other mail got through. If nothing did,
  // the trouble is more likely a server that is down than the mail, and no mail is lost.
  let waiting = unreadable.length;
  if (unreadable.length < fresh.length) {
    for (const id of unreadable) {
      attempts[id] = (attempts[id] ?? 0) + 1;
      if (attempts[id] < GIVE_UP_AFTER) continue;
      seen.add(id);
      delete attempts[id];
      waiting -= 1;
    }
    await chrome.storage.local.set({ attempts, seenIds: [...seen].slice(-5000) });
  }

  // Noting opened mail is an extra. If it fails, the scan is still complete.
  await syncUnread(token).catch((error) => console.warn(error.message));

  // While a mail is still to be retried, the start point stays put so it is listed again.
  if (choice.type === 'new' && waiting === 0) await chrome.storage.local.set({ lastScan: startedAt });
  await clearFailure();
  // A month or date scan starts the automatic checks only if they would have run anyway.
  if (choice.type === 'new') await chrome.alarms.create(ALARM, { periodInMinutes: SCAN_EVERY });
  else await resumeScans();

  const failed = unreadable.length;
  const counts = { checked: fresh.length - failed, skipped: ids.length - fresh.length, failed, cut };
  // A month or date scan answers for the whole period, including mail scanned before.
  if (choice.type !== 'new') return reportPeriod(range, counts);

  return { ...counts, important: flagged.length };
}
