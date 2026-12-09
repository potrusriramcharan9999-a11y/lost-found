import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const isWindows = process.platform === 'win32';
const npmBin = isWindows ? 'npm.cmd' : 'npm';

const procs = [];

function startProcess(name, args) {
  const child = spawn(npmBin, args, {
    cwd: rootDir,
    stdio: 'inherit',
    shell: isWindows,
  });
  child.on('exit', (code) => {
    if (code !== 0 && code !== null) {
      console.error(`[${name}] exited with code ${code}`);
    }
  });
  procs.push(child);
  return child;
}

startProcess('server', ['--prefix', 'server', 'run', 'dev']);
startProcess('client', ['--prefix', 'client', 'run', 'dev']);

function shutdown() {
  for (const p of procs) {
    if (!p.killed) {
      p.kill();
    }
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
