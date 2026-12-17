// Publishes the demo website to GitHub Pages: builds it, then puts the result on the gh-pages branch.
// Run it with: npm run publish-demo   (it asks nothing, so only run it when you mean to publish)
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const run = (command, args, cwd) => execFileSync(command, args, { cwd, stdio: 'inherit' });
const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const git = (...args) => execFileSync('git', args, { cwd: root }).toString().trim();
const remote = git('remote', 'get-url', 'origin');
const author = [`-c`, `user.name=${git('config', 'user.name')}`, '-c', `user.email=${git('config', 'user.email')}`]; // the new folder has no identity of its own

// npm is a script on Windows, so it needs a shell. The git commands below do not.
execFileSync('npm --prefix client run build:demo', { cwd: root, stdio: 'inherit', shell: true });

// A fresh folder holding only the built site, pushed as the whole gh-pages branch.
const site = mkdtempSync(join(tmpdir(), 'due-check-pages-'));
cpSync(join(root, 'client', 'dist'), site, { recursive: true });
writeFileSync(join(site, '.nojekyll'), ''); // tells GitHub Pages to serve the files as they are
run('git', ['init', '-q', '-b', 'gh-pages'], site);
run('git', ['add', '-A'], site);
run('git', [...author, 'commit', '-q', '-m', 'Update the demo site'], site);
run('git', ['push', '-q', '-f', remote, 'gh-pages'], site);
console.log('Published. It can take a minute to appear.');
