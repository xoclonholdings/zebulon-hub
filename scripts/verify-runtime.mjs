import { spawn } from 'node:child_process';
import { once } from 'node:events';

const port = 20000 + Math.floor(Math.random() * 20000);
const baseUrl = `http://127.0.0.1:${port}`;
let serverOutput = '';

const server = spawn(process.execPath, ['dist/server/server/index.js'], {
  cwd: process.cwd(),
  env: {
    ...process.env,
    NODE_ENV: 'production',
    PORT: String(port),
    SESSION_SECRET: 'runtime-verification-only-not-a-deployment-secret',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});

server.stdout.on('data', (chunk) => { serverOutput += chunk; });
server.stderr.on('data', (chunk) => { serverOutput += chunk; });

async function stopServer() {
  if (server.exitCode !== null || server.signalCode !== null) return;
  const exited = once(server, 'exit');
  server.kill('SIGTERM');
  await Promise.race([
    exited,
    new Promise((resolve) => setTimeout(resolve, 3000)),
  ]);
  if (server.exitCode === null && server.signalCode === null) server.kill('SIGKILL');
}

try {
  let healthy = false;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    if (server.exitCode !== null) throw new Error(`Server exited with code ${server.exitCode}`);
    try {
      const response = await fetch(`${baseUrl}/health`);
      if (response.ok) {
        const health = await response.json();
        if (health.ok === true && health.service === 'zcos') {
          healthy = true;
          break;
        }
      }
    } catch {
      // The listener may still be starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }

  if (!healthy) throw new Error('Server did not become healthy within 10 seconds');

  const rootResponse = await fetch(`${baseUrl}/`);
  const html = await rootResponse.text();
  if (!rootResponse.ok) throw new Error(`Frontend root returned HTTP ${rootResponse.status}: ${html}`);
  if (!html.includes('<div id="root">')) throw new Error('Frontend root did not return the built ZCOS application');

  console.log('ZCOS runtime verified: production API health and built frontend are served correctly.');
} catch (error) {
  console.error(serverOutput.trim());
  throw error;
} finally {
  await stopServer();
}
