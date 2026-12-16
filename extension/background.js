import { getMails, ingestMail } from './api.js';
import { dueReminders } from './remind.js';
import { getSummary, getToken, listRecentIds } from './gmail.js';

const APP = 'http://localhost:5173';
const MENU_ID = 'send-to-tracker';
const ALARM = 'scan-mail';
const REMIND = 'remind';

// Reminders do not need Gmail access, so they start as soon as the extension does.
const startReminders = () => chrome.alarms.create(REMIND, { delayInMinutes: 1, periodInMinutes: 30 });
chrome.runtime.onInstalled.addListener(startReminders);
chrome.runtime.onStartup.addListener(startReminders);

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

  scan(true)
    .then((result) => reply({ result }))
    .catch((error) => reply({ error: error.message }));
  return true; // the reply comes later
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM) scan(false).catch((error) => console.warn(error.message));
  if (alarm.name === REMIND) remind().catch((error) => console.warn(error.message));
});

chrome.notifications.onClicked.addListener(() => chrome.tabs.create({ url: APP }));

async function remind() {
  const { reminded = {} } = await chrome.storage.local.get('reminded');
  for (const mail of dueReminders(await getMails(), reminded)) {
    const hours = Math.max(1, Math.round((new Date(mail.deadline) - Date.now()) / 3_600_000));
    chrome.notifications.create(mail._id, {
      type: 'basic',
      iconUrl: 'icon.png',
      title: `Due in ${hours}h`,
      message: mail.title,
    });
    reminded[mail._id] = Date.now();
  }
  await chrome.storage.local.set({ reminded });
}

async function scan(interactive) {
  const token = await getToken(interactive);
  const { seenIds = [] } = await chrome.storage.local.get('seenIds');
  const seen = new Set(seenIds);

  // Remembering what was checked also stops deleted mail from coming back.
  const fresh = (await listRecentIds(token, seen.size === 0)).filter((id) => !seen.has(id));
  let important = 0;

  for (const id of fresh) {
    const { gmailId, sender, subject, snippet, receivedAt } = await getSummary(id, token);
    const from = sender.replace(/\s*<[^>]*>/, '').replaceAll('"', '');
    const address = sender.match(/<([^>]+)>/)?.[1] ?? sender;
    if (await ingestMail({ gmailId, from, address, text: `Subject: ${subject}\n${snippet}`, receivedAt })) important += 1;
    seen.add(id);
  }

  await chrome.storage.local.set({ seenIds: [...seen].slice(-1000) });
  await chrome.alarms.create(ALARM, { periodInMinutes: 360 }); // every six hours

  if (important > 0) {
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'icon.png',
      title: 'Due Check',
      message: important === 1 ? '1 mail needs your attention' : `${important} mails need your attention`,
    });
  }
  return { checked: fresh.length, important };
}