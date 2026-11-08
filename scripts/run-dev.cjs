const path = require('node:path');
const fs = require('node:fs');
const net = require('node:net');
const { spawn } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
function occupied(port) {
  return new Promise(resolve => {
    const socket = net.connect(port, '127.0.0.1');
    const finish = value => { socket.destroy(); resolve(value); };
    socket.once('connect', () => finish(true));
    socket.once('error', () => finish(false));
    socket.setTimeout(500, () => finish(false));
  });
}
async function main() {
  for (const [folder, port] of [['api', 4000], ['frontend', 3000]]) {
    if (await occupied(port)) { console.log(`Port ${port} already active; no duplicate ${folder} started.`); continue; }
    const dir = path.join(root, folder);
    const out = fs.openSync(path.join(dir, 'dev-stdout.log'), 'a');
    const err = fs.openSync(path.join(dir, 'dev-stderr.log'), 'a');
    const child = spawn(process.env.ComSpec || 'cmd.exe', ['/d', '/c', 'npm run dev'], {
      cwd: dir, detached: true, windowsHide: true, stdio: ['ignore', out, err],
    });
    child.on('error', error => console.error(error.message));
    child.unref(); fs.closeSync(out); fs.closeSync(err);
  }
  for (let i = 0; i < 40; i++) {
    try {
      const api = await fetch('http://127.0.0.1:4000/api/health', { signal: AbortSignal.timeout(2000) }).then(r => r.json());
      const web = await fetch('http://127.0.0.1:3000', { signal: AbortSignal.timeout(2000) }).then(r => r.text());
      if (api.status === 'ok' && api.database === 'mysql' && web.includes('/src/main.tsx')) {
        console.log('READY: http://127.0.0.1:3000');
        console.log('Services run in background. Logs are in api/frontend dev-stdout.log and dev-stderr.log.');
        console.log('Configure SMTP and Gemini credentials in api/.env separately.');
        return;
      }
    } catch {}
    await wait(2000);
  }
  throw new Error('Services not ready. Check port conflicts and api/frontend dev logs.');
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
