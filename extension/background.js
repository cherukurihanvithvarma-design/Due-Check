import { getKeywords, saveFlagged, saveScanLog } from './api.js';
import { getSummary, getToken, listRecentIds } from './gmail.js';
import { scoreEmail } from './score.js';

const APP = 'http://localhost:5173';
const MENU_ID = 'add-to-tracker';
const ALARM = 'scan-mail';

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({ id: MENU_ID, title: 'Add to Assignment Tracker', contexts: ['selection'] });
});

// Selected text opens the "new assignment" form. It works without any Gmail setup.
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
  chrome.tabs.create({ url: `${APP}/assignments/new#email=${encodeURIComponent(text.slice(0, 20000))}` });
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
});

chrome.notifications.onClicked.addListener(() => chrome.tabs.create({ url: `${APP}/flagged` }));

async function scan(interactive) {
  const token = await getToken(interactive);
  const keywords = await getKeywords();
  const { seenIds = [] } = await chrome.storage.local.get('seenIds');
  const seen = new Set(seenIds);

  // Remembering what was checked also stops dismissed emails from coming back.
  const fresh = (await listRecentIds(token)).filter((id) => !seen.has(id));
  let flagged = 0;

  for (const id of fresh) {
    const email = await getSummary(id, token);
    const result = scoreEmail(email, keywords);
    if (result.flagged) {
      const isNew = await saveFlagged({ ...email, score: result.score, matchedWords: result.matchedWords });
      if (isNew) flagged += 1;
    }
    seen.add(id);
  }

  await chrome.storage.local.set({ seenIds: [...seen].slice(-1000) });
  await saveScanLog({ checked: fresh.length, flagged });
  await chrome.alarms.create(ALARM, { periodInMinutes: 15 });

  if (flagged > 0) {
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'icon.png',
      title: 'Assignment Tracker',
      message: flagged === 1 ? '1 email needs your attention' : `${flagged} emails need your attention`,
    });
  }
  return { checked: fresh.length, flagged };
}
