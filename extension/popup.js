import { getAssignments } from './api.js';
import { describeNext } from './next.js';

const APP = 'http://localhost:5173';
const $ = (id) => document.getElementById(id);

// Until a real client ID is put in the manifest, Gmail scanning cannot work.
const gmailReady = !chrome.runtime.getManifest().oauth2.client_id.startsWith('YOUR_CLIENT_ID');

/** Show the next deadline, or how to start the app if it is not running. */
async function refresh() {
  let assignments;
  try {
    // Both halves must be up. "no-cors" is enough to know the web app answers.
    [assignments] = await Promise.all([getAssignments(), fetch(APP, { mode: 'no-cors' })]);
  } catch {
    $('offline').hidden = false;
    $('online').hidden = true;
    return;
  }
  $('offline').hidden = true;
  $('online').hidden = false;

  const next = describeNext(assignments);
  $('countdown').textContent = next.countdown;
  $('countdown').className = `countdown ${next.urgency}`;
  $('company').textContent = next.title;
  $('detail').textContent = next.detail;
}

function showStatus(message, isError = false) {
  $('status').textContent = message;
  $('status').className = isError ? 'error' : '';
}

async function scan() {
  $('scan').disabled = true;
  showStatus('Scanning…');
  try {
    const { result, error } = await chrome.runtime.sendMessage({ type: 'scan' });
    if (error) showStatus(error, true);
    else showStatus(`${result.checked} new emails checked, ${result.flagged} flagged.`);
  } catch (failure) {
    showStatus(failure.message, true);
  }
  $('scan').disabled = false;
}

if (!gmailReady) {
  $('scan').disabled = true;
  showStatus('Gmail scanning needs a one-time Google setup, described in extension/README.md.');
}

$('scan').addEventListener('click', scan);
$('retry').addEventListener('click', refresh);
$('app').addEventListener('click', () => chrome.tabs.create({ url: APP }));
$('flagged').addEventListener('click', () => chrome.tabs.create({ url: `${APP}/flagged` }));
refresh();
