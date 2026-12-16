import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { bodyText } from '../../extension/body.js';

const folder = new URL('../../extension/', import.meta.url);

// Chrome loads these as modules and refuses to start on a single mistake, so parse them the same way.
describe('mail body', () => {
  it('keeps the address behind a link and drops the markup', () => {
    const html = '<style>p{}</style><p>Please <a href="https://meet.google.com/a">join the call</a> &amp; be on time</p>';
    const data = Buffer.from(html).toString('base64url');

    const text = bodyText({ mimeType: 'multipart/alternative', parts: [{ mimeType: 'text/html', body: { data } }] });

    assert.equal(text, 'Please join the call https://meet.google.com/a & be on time');
  });
});

describe('extension scripts', () => {
  for (const file of readdirSync(folder).filter((name) => name.endsWith('.js'))) {
    it(`${file} parses`, () => {
      const input = readFileSync(new URL(file, folder));
      assert.doesNotThrow(() => execFileSync(process.execPath, ['--input-type=module', '--check'], { input, stdio: 'pipe' }));
    });
  }
});
