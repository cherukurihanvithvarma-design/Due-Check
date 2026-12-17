// Runs a month scan against a pretend Chrome and Gmail.
import assert from 'node:assert/strict';
import { it } from 'node:test';

it('a month scan opens its result in the current tab', async () => {
  const calls = [];
  let active = [{ id: 7 }];
  const on = () => ({ addListener() {} });
  globalThis.chrome = {
    runtime: { onInstalled: on(), onStartup: on(), onMessage: on() }, contextMenus: { create() {}, onClicked: on() },
    alarms: { create() {}, get: async () => ({}), onAlarm: on() }, notifications: { create() {}, onClicked: on() },
    action: { setBadgeText: async () => {} }, identity: {}, storage: { local: { get: async () => ({}), set: async () => {}, remove: async () => {} } },
    tabs: { query: async () => active, update: async (...a) => calls.push(['update', ...a]), create: async (...a) => calls.push(['create', ...a]) },
  };
  globalThis.fetch = async () => new Response('[]', { status: 200 });
  // reportPeriod is not exported, so run it through a month scan with Gmail pretended empty.
  globalThis.fetch = async (input) => String(input).includes('gmail.googleapis.com')
    ? new Response(JSON.stringify({ messages: [], historyId: '1' }), { status: 200 })
    : new Response('[]', { status: 200 });
  chrome.identity.getAuthToken = async () => ({ token: 't' });
  const listeners = [];
  chrome.runtime.onMessage = { addListener: (fn) => listeners.push(fn) };
  await import(new URL('../../extension/background.js', import.meta.url).href);
  const run = () => new Promise((done) => listeners[0]({ type: 'scan', choice: { type: 'month', month: '2026-11' } }, null, done));
  let out = await run();
  assert.ok(!out.error, out.error);
  assert.equal(calls[0][0], 'update'); assert.equal(calls[0][1], 7);
  console.log('ok  results open in the tab you were using');
  calls.length = 0; active = [];
  out = await run();
  assert.equal(calls[0][0], 'create');
  console.log('ok  a new tab only when there is none');
});
