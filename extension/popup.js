const APP = 'http://localhost:5173';
const status = document.getElementById('status');
const scanButton = document.getElementById('scan');

scanButton.addEventListener('click', async () => {
  scanButton.disabled = true;
  status.textContent = 'Scanning…';

  const { result, error } = await chrome.runtime.sendMessage({ type: 'scan' });
  status.textContent = error ?? `${result.checked} new emails checked, ${result.flagged} flagged.`;
  scanButton.disabled = false;
});

document.getElementById('flagged').addEventListener('click', () => chrome.tabs.create({ url: `${APP}/flagged` }));
document.getElementById('app').addEventListener('click', () => chrome.tabs.create({ url: APP }));
