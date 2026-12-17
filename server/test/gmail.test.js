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
