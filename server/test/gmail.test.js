// Runs the extension's Gmail requests against a pretend Gmail.
import assert from 'node:assert/strict';
import { it } from 'node:test';

it('Gmail answers that mean "too fast" are retried', async () => {
  globalThis.chrome = { identity: { removeCachedAuthToken: async () => {} } };
  let calls = 0;
  const msg = { id: 'x', internalDate: '0', payload: { headers: [], body: { data: btoa('hi') }, mimeType: 'text/plain' } };
  globalThis.fetch = async () => (++calls === 1
    ? new Response(JSON.stringify({ error: { message: 'Rate Limit Exceeded', errors: [{ reason: 'userRateLimitExceeded' }] } }), { status: 403 })
    : new Response(JSON.stringify(msg), { status: 200 }));
  const { getMessage } = await import(new URL('../../extension/gmail.js', import.meta.url).href);
  await getMessage('x', 't');
  assert.equal(calls, 2);
  console.log('ok  a "too fast" 403 is retried');
  calls = -5;
  globalThis.fetch = async () => new Response(JSON.stringify({ error: { message: 'Gmail API has not been used', errors: [{ reason: 'accessNotConfigured' }] } }), { status: 403 });
  await assert.rejects(getMessage('x', 't'), /403: Gmail API has not been used/);
  console.log('ok  a real 403 says why');
});

// Waiting is skipped here, so these tests do not sit through the real pauses.
const noWait = () => {
  const real = globalThis.setTimeout;
  globalThis.setTimeout = (callback) => real(callback, 0);
  return () => { globalThis.setTimeout = real; };
};

it('a "too fast" answer in the newer Google format is retried too', async () => {
  globalThis.chrome = { identity: { removeCachedAuthToken: async () => {} } };
  const restore = noWait();
  let calls = 0;
  const msg = { id: 'x', internalDate: '0', payload: { headers: [], body: { data: btoa('hi') }, mimeType: 'text/plain' } };
  // No "errors" list, only a status and a reason inside "details".
  const tooFast = { error: { code: 403, status: 'PERMISSION_DENIED', message: 'Request limit hit', details: [{ reason: 'RATE_LIMIT_EXCEEDED' }] } };
  globalThis.fetch = async () => (++calls <= 2
    ? new Response(JSON.stringify(tooFast), { status: 403 })
    : new Response(JSON.stringify(msg), { status: 200 }));
  const { getMessage } = await import(new URL('../../extension/gmail.js', import.meta.url).href);
  try {
    await getMessage('x', 't');
  } finally {
    restore();
  }
  assert.equal(calls, 3);
});

it('keeps waiting through a long slow-down, then says what to do', async () => {
  globalThis.chrome = { identity: { removeCachedAuthToken: async () => {} } };
  const restore = noWait();
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    return new Response(JSON.stringify({ error: { message: 'User-rate limit exceeded', errors: [{ reason: 'userRateLimitExceeded' }] } }), { status: 403 });
  };
  const { getMessage } = await import(new URL('../../extension/gmail.js', import.meta.url).href);
  try {
    await assert.rejects(getMessage('x', 't'), /too many requests.*press Scan again/i);
  } finally {
    restore();
  }
  assert.equal(calls, 6); // the first try and five waits
});

it('slows down after Gmail says "too fast", so later mails stay under the limit', async () => {
  globalThis.chrome = { identity: { removeCachedAuthToken: async () => {} } };
  const delays = [];
  const real = globalThis.setTimeout;
  globalThis.setTimeout = (callback, delay) => { delays.push(delay); return real(callback, 0); };
  const msg = { id: 'x', internalDate: '0', payload: { headers: [], body: { data: btoa('hi') }, mimeType: 'text/plain' } };
  const quota = { error: { message: "Quota exceeded for quota metric 'Total Query Cost' and limit 'Units per minute per user'" } };
  let calls = 0;
  globalThis.fetch = async () => (++calls === 1 ? new Response(JSON.stringify(quota), { status: 403 }) : new Response(JSON.stringify(msg), { status: 200 }));
  const { getMessage, resetPace } = await import(new URL('../../extension/gmail.js', import.meta.url).href);
  try {
    resetPace();
    await getMessage('x', 't'); // hits the limit once, waits, then works
    delays.length = 0;
    await getMessage('x', 't'); // a later mail should now be asked for more gently
  } finally {
    globalThis.setTimeout = real;
    resetPace();
  }
  assert.ok(delays.some((delay) => delay >= 200), `expected a pause between mails, got ${delays}`);
});
