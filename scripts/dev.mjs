import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const backendDir = path.join(rootDir, 'backend');

const isWindows = process.platform === 'win32';

const python = isWindows ? 'python' : 'python3';
const viteCommand = isWindows ? 'npx.cmd' : 'npx';

const fastapi = spawn(
  python,
  ['-m', 'uvicorn', 'app.main:app', '--reload', '--host', '127.0.0.1', '--port', '8001'],
  {
    cwd: backendDir,
    stdio: 'inherit',
    env: process.env,
    shell: isWindows
  }
);

const vite = spawn(
  viteCommand,
  ['vite', '--port=3000', '--host=0.0.0.0'],
  {
    cwd: rootDir,
    stdio: 'inherit',
    env: process.env,
    shell: isWindows
  }
);

function shutdown(signal) {
  fastapi.kill(signal);
  vite.kill(signal);
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

fastapi.on('error', (error) => {
  console.error('FastAPI startup error:', error.message);
});

vite.on('error', (error) => {
  console.error('Vite startup error:', error.message);
});

fastapi.on('exit', (code) => {
  if (code !== null && code !== 0) {
    vite.kill('SIGTERM');
    process.exit(code);
  }
});

vite.on('exit', (code) => {
  fastapi.kill('SIGTERM');
  process.exit(code ?? 0);
});