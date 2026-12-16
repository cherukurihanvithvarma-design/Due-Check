import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const folder = new URL('../../extension/', import.meta.url);

// Chrome loads these as modules and refuses to start on a single mistake, so parse them the same way.
describe('extension scripts', () => {
  for (const file of readdirSync(folder).filter((name) => name.endsWith('.js'))) {
    it(`${file} parses`, () => {
      const input = readFileSync(new URL(file, folder));
      assert.doesNotThrow(() => execFileSync(process.execPath, ['--input-type=module', '--check'], { input, stdio: 'pipe' }));
    });
  }
});
