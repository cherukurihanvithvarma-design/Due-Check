// Publishes the demo website to GitHub Pages: builds it, then puts the result on the gh-pages branch.
// Run it with: npm run publish-demo   (it asks nothing, so only run it when you mean to publish)
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const run = (command, args, cwd) => execFileSync(command, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32' });
const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const remote = execFileSync('git', ['remote', 'get-url', 'origin'], { cwd: root }).toString().trim();

run('npm', ['--prefix', 'client', 'run', 'build:demo'], root);

// A fresh folder holding only the built site, pushed as the whole gh-pages branch.
const site = mkdtempSync(join(tmpdir(), 'due-check-pages-'));
cpSync(join(root, 'client', 'dist'), site, { recursive: true });
writeFileSync(join(site, '.nojekyll'), ''); // tells GitHub Pages to serve the files as they are
run('git', ['init', '-q', '-b', 'gh-pages'], site);
run('git', ['add', '-A'], site);
run('git', ['commit', '-q', '-m', 'Update the demo site'], site);
run('git', ['push', '-q', '-f', remote, 'gh-pages'], site);
console.log('Published. It can take a minute to appear.');
