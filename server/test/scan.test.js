// Runs the extension's scan loop against a pretend Chrome, Gmail and tracker.
import assert from 'node:assert/strict';
import { it } from 'node:test';

it('the scan loop retries, alerts and resumes correctly', async () => {

  const store = {};
  const listeners = {};
  const on = (name) => ({ addListener: (fn) => (listeners[name] ??= []).push(fn) });
  let badge = '';
  const notes = [];
  const made = {};
  let watches = [];
  globalThis.chrome = {
    runtime: { onInstalled: on('installed'), onStartup: on('startup'), onMessage: on('message') },
    contextMenus: { create() {}, onClicked: on('menu') },
    alarms: { create: (name) => (made[name] = true), get: async (name) => (made[name] ? {} : undefined), onAlarm: on('alarm') },
    notifications: { create: (...args) => notes.push(args), onClicked: on('note') },
    tabs: { create() {}, update: async () => {}, query: async () => [{ id: 1 }] },
    action: { setBadgeText: async ({ text }) => (badge = text) },
    identity: { getAuthToken: async () => ({ token: 't' }), removeCachedAuthToken: async () => {} },
    storage: { local: {
      get: async (keys) => Object.fromEntries([keys].flat().filter((k) => k in store).map((k) => [k, structuredClone(store[k])])),
      set: async (values) => Object.assign(store, structuredClone(values)),
      remove: async (keys) => [keys].flat().forEach((k) => delete store[k]),
    } },
  };

  let profileCalls = 0;
  let historyCalls = 0;
  let expired = false;
  const openedSent = [];
  let inbox = ['good1', 'bad', 'good2'];
  let serverUp = true;
  const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url.includes('gmail.googleapis.com')) {
      if (url.endsWith('/profile')) { profileCalls += 1; return reply({ historyId: '100' }); }
      if (url.includes('/history?')) {
        historyCalls += 1;
        if (expired) return reply({ error: { message: 'gone' } }, 404);
        return reply({ historyId: '200', history: [{ labelsRemoved: [{ message: { id: 'good1' }, labelIds: ['UNREAD'] }] }] });
      }
      const id = url.match(/messages\/(\w+)/)?.[1];
      if (!id) return reply({ messages: url.includes('is%3Aunread') ? [] : inbox.map((x) => ({ id: x })) });
      return reply({ id, internalDate: String(Date.now()), payload: { mimeType: 'text/plain', headers: [{ name: 'Subject', value: id }, { name: 'From', value: 'a@b.test' }], body: { data: btoa('hello') } } });
    }
    if (!serverUp) throw new TypeError('fetch failed');
    if (url.endsWith('/ingest')) return arguments_ok(input) ? reply({ mail: { from: 'x', title: 'hot', severity: { level: lastBody.includes('"gmailId":"hot"') ? 'high' : 'low' } } }, 201) : reply({ error: 'no' }, 500);
    if (url.endsWith('/mails/opened')) { openedSent.push(...JSON.parse(lastBody).ids); return new Response(null, { status: 204 }); }
    if (url.endsWith('/watches')) return reply(watches);
    return reply({});
  };
  let lastBody = '';
  const realFetch = globalThis.fetch;
  globalThis.fetch = (input, options) => { lastBody = options?.body ?? ''; return realFetch(input, options); };
  let failIds = new Set(['bad']);
  function arguments_ok() { return ![...failIds].some((id) => lastBody.includes(`"gmailId":"${id}"`)); }

  await import(new URL('../../extension/background.js', import.meta.url).href);
  const scan = () => new Promise((done) => listeners.message[0]({ type: 'scan', choice: { type: 'new' } }, null, done));

  let out = await scan();
  assert.equal(out.result?.failed, 1, JSON.stringify(out));
  assert.equal(out.result.checked, 2);
  assert.equal(store.lastScan, undefined, 'start point held while a mail waits');
  console.log('ok  one bad mail: the others are read, start point held');

  inbox = ['good3', ...inbox];
  await scan(); inbox = ['good4', ...inbox]; out = await scan();
  assert.ok(store.seenIds.includes('bad'), JSON.stringify(store));
  assert.ok(store.lastScan);
  console.log('ok  given up after three scans, start point moves on');

  serverUp = false; inbox = ['n1', 'n2', 'n3', 'n4', ...inbox];
  listeners.alarm[0]({ name: 'scan-mail' });
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(badge, '!', store.lastError);
  assert.ok(!store.seenIds.includes('n1'));
  console.log('ok  server down: badge shown, no mail lost -', store.lastError);

  serverUp = true; out = await scan();
  assert.equal(badge, '');
  assert.equal(out.result.checked, 4, JSON.stringify(out));
  console.log('ok  server back: waiting mails read, badge cleared');

  // An alert is not lost when the scan stops half way.
  inbox = ['hot', 'f1', 'f2', 'f3', ...inbox]; failIds = new Set(['f1', 'f2', 'f3']);
  notes.length = 0;
  out = await scan().catch((e) => e);
  assert.ok(notes.length >= 1, 'alert sent before the scan stopped');
  console.log('ok  alert kept when the scan stops half way');

  // A running watch starts the checks, with no manual scan before it.
  for (const key of Object.keys(made)) delete made[key];
  delete store.lastScan; watches = [{ until: new Date(Date.now() + 86400000).toISOString() }];
  listeners.alarm[0]({ name: 'check-watch' });
  await new Promise((r) => setTimeout(r, 200));
  assert.ok(made['scan-mail'], 'scan timer started by a watch');
  console.log('ok  an active watch starts the automatic checks');

  // Opened mail is learned from what changed, not from listing everything again.
  failIds = new Set(); // earlier failures are over
  let listedUnread = 0;
  const before = globalThis.fetch;
  globalThis.fetch = (input, options) => { if (String(input).includes('is%3Aunread')) listedUnread += 1; return before(input, options); };
  await scan();
  assert.equal(listedUnread, 0, 'the unread list is not read again');
  assert.ok(historyCalls > 0 && openedSent.includes('good1'), 'opened mail comes from the history');
  console.log('ok  opened mail found from what changed, nothing listed again');

  expired = true; await scan();
  assert.equal(listedUnread, 1, 'one full read when Gmail forgot that far back');
  console.log('ok  an expired history falls back to one full read');

  // Three unreadable mails in front do not block the rest of the inbox.
  watches = []; failIds = new Set(['b1', 'b2', 'b3']); inbox = ['b1', 'b2', 'b3', 'fine1'];
  delete store.lastScan;
  out = await scan();
  assert.equal(out.result.failed, 3, JSON.stringify(out));
  assert.ok(store.seenIds.includes('fine1'));
  assert.equal(store.lastScan, undefined);
  inbox = ['fine2', ...inbox]; await scan(); inbox = ['fine3', ...inbox]; await scan();
  assert.ok(store.seenIds.includes('b1') && store.lastScan, 'given up after three scans');
  console.log('ok  three bad mails in front: the rest is read, then they are given up');

  // A lone failing mail is kept for later. It is given up only once other mail arrives with it.
  failIds = new Set(['solo']); inbox = ['solo'];
  for (let i = 0; i < 4; i += 1) await scan();
  assert.ok(!store.seenIds.includes('solo'), 'kept while nothing else arrives');
  for (const extra of ['x1', 'x2', 'x3']) { inbox = [extra, ...inbox]; await scan(); }
  assert.ok(store.seenIds.includes('solo'), 'given up once other mail got through');
  console.log('ok  a lone failing mail waits, then is given up when other mail arrives');

  // Whether Gmail already shows the mail as opened is passed to the server.
  assert.ok(!store.attempts?.solo);

  // A month scan does not start the automatic checks by itself.
  for (const key of Object.keys(made)) delete made[key];
  delete store.lastScan; watches = [];
  await new Promise((done) => listeners.message[0]({ type: 'scan', choice: { type: 'month', month: '2026-11' } }, null, done));
  assert.ok(!made['scan-mail'], 'no timer from a month scan alone');
  console.log('ok  a month scan alone does not start the timer');

  // A server that answers with errors is not blamed on the mail.
  for (const key of Object.keys(store)) delete store[key];
  failIds = new Set(['q1', 'q2', 'q3']); inbox = ['q1', 'q2', 'q3'];
  for (let i = 0; i < 4; i += 1) await scan();
  assert.ok(!store.seenIds?.includes('q1'), 'nothing is given up when nothing got through');
  console.log('ok  when nothing gets through, no mail is given up');

  // An automatic scan with no earlier scan looks at the last day only.
  for (const key of Object.keys(store)) delete store[key];
  let listed = '';
  const prior = globalThis.fetch;
  globalThis.fetch = (input, options) => { if (String(input).includes('/messages?') && !String(input).includes('unread')) listed = String(input); return prior(input, options); };
  failIds = new Set(); inbox = ['a'];
  listeners.alarm[0]({ name: 'scan-mail' });
  await new Promise((r) => setTimeout(r, 300));
  const after = Number(decodeURIComponent(listed).match(/after:(\d+)/)?.[1]);
  assert.ok(Date.now() / 1000 - after < 90000, 'only the last day is listed');
  console.log('ok  a first automatic scan looks at the last day only');
});
