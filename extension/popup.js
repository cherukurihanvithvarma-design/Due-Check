import { getMails } from './api.js';
import { describeNext } from './next.js';
import { scanRange } from './range.js';

const APP = 'http://localhost:5173';
const $ = (id) => document.getElementById(id);

// Until a real client ID is put in the manifest, Gmail scanning cannot work.
const gmailReady = !chrome.runtime.getManifest().oauth2.client_id.startsWith('YOUR_CLIENT_ID');

/** Show the next deadline or meeting, or how to start the app if it is not running. */
async function refresh() {
  let mails;
  try {
    // Both halves must be up. "no-cors" is enough to know the web app answers.
    [mails] = await Promise.all([getMails(), fetch(APP, { mode: 'no-cors' })]);
  } catch {
    $('offline').hidden = false;
    $('online').hidden = true;
    return;
  }
  $('offline').hidden = true;
  $('online').hidden = false;

  const next = describeNext(mails);
  $('countdown').textContent = next.countdown;
  $('countdown').className = `countdown ${next.urgency}`;
  $('company').textContent = next.title;
  $('detail').textContent = next.detail;
}

function showStatus(message, isError = false) {
  $('status').textContent = message;
  $('status').className = isError ? 'error' : '';
}

function chosen() {
  return { type: $('scan-type').value, month: $('month').value, from: $('from').value, to: $('to').value };
}

/** Shows only the pickers the chosen kind of scan needs. */
function showPickers() {
  $('pick-month').hidden = $('scan-type').value !== 'month';
  $('pick-dates').hidden = $('scan-type').value !== 'dates';
  showStatus('');
}

function showProgress(progress) {
  if (!progress) return;
  $('scan').disabled = true;
  showStatus(`Reading ${progress.done + 1} of ${progress.total}. You can close this; it carries on.`);
}

async function scan() {
  const choice = chosen();
  try {
    scanRange(choice); // check the dates before doing anything
  } catch (problem) {
    showStatus(problem.message, true);
    return;
  }
  $('scan').disabled = true;
  showStatus('Scanning…');
  try {
    const { result, error } = await chrome.runtime.sendMessage({ type: 'scan', choice });
    if (error) showStatus(error, true);
    else {
      const skipped = result.skipped ? `, ${result.skipped} already scanned` : '';
      const failed = result.failed ? ` ${result.failed} could not be read; they will be tried again.` : '';
      const cut = result.cut ? ' Too many to read at once; pick a shorter range for the rest.' : '';
      showStatus(
        result.total === undefined
          ? `${result.checked} new emails checked${skipped}, ${result.important} important.${failed}${cut}`
          : `${result.important} important of ${result.total} emails in these dates.${failed}${cut}`,
      );
    }
  } catch (failure) {
    showStatus(failure.message, true);
  }
  $('scan').disabled = false;
}

if (!gmailReady) {
  $('scan').disabled = true;
  showStatus('Gmail scanning needs a one-time Google setup, described in extension/README.md.');
}

const today = new Date().toLocaleDateString('en-CA'); // yyyy-mm-dd
$('from').max = $('to').max = $('to').value = today;
$('month').max = $('month').value = today.slice(0, 7);
$('from').value = `${today.slice(0, 7)}-01`;

$('scan-type').addEventListener('change', showPickers);
$('scan').addEventListener('click', scan);

// Why the last automatic scan failed, if it did.
chrome.storage.local.get('lastError').then(({ lastError }) => {
  if (lastError && gmailReady) showStatus(`The last automatic scan failed: ${lastError}`, true);
});

// A scan may already be running from before the popup was opened.
chrome.storage.local.get('progress').then(({ progress }) => showProgress(progress));
chrome.storage.onChanged.addListener((changes) => {
  if (!changes.progress) return;
  showProgress(changes.progress.newValue);
  if (!changes.progress.newValue) $('scan').disabled = false;
});
$('retry').addEventListener('click', refresh);
// Opens in the tab you are on, so the browser's back arrow returns you to it.
$('app').addEventListener('click', async () => {
  const [current] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (current?.id !== undefined) await chrome.tabs.update(current.id, { url: APP });
  else await chrome.tabs.create({ url: APP });
  window.close();
});
refresh();
