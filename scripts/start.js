// Starts the server and the web app together, so one command is enough.
// Press Ctrl+C once to stop both.
import { spawn } from 'node:child_process';

const parts = [
  { name: 'server', folder: 'server', command: 'npm start' },
  { name: 'app', folder: 'client', command: 'npm run dev' },
];

const running = parts.map(({ name, folder, command }) => {
  // A shell is needed on Windows to run npm.
  const child = spawn(command, { cwd: new URL(`../${folder}`, import.meta.url), shell: true, stdio: 'inherit' });
  child.on('exit', (code) => {
    console.log(`The ${name} stopped (code ${code}). Stopping the other one too.`);
    stopAll();
  });
  return child;
});

function stopAll() {
  running.forEach((child) => child.kill());
  setTimeout(() => process.exit(0), 500);
}

process.on('SIGINT', stopAll);
console.log('Starting. Open http://localhost:5173 when both say they are ready.');
