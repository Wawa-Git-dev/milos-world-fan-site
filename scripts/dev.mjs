// Starts the API server (with --watch) and the Vite dev server together.
// In development the API always runs on DEV_API_PORT (default 8787), never on PORT,
// so a PORT meant for Vite or production can't make the two servers collide.
// Vite proxies /api to it (see vite.config.ts).
import { spawn } from 'node:child_process';

const apiPort = process.env.DEV_API_PORT ?? '8787';
const env = { ...process.env, DEV_API_PORT: apiPort };

const procs = [
  // an explicit PORT wins over the one in .env (Node never overrides existing env vars)
  spawn(process.execPath, ['--env-file-if-exists=.env', '--watch', 'server/index.ts'], { stdio: 'inherit', env: { ...env, PORT: apiPort } }),
  spawn(process.execPath, ['node_modules/vite/bin/vite.js'], { stdio: 'inherit', env }),
];

const stopAll = () => {
  for (const p of procs) if (!p.killed) p.kill();
  process.exit(0);
};
for (const p of procs) p.on('exit', (code) => code && stopAll());
process.on('SIGINT', stopAll);
process.on('SIGTERM', stopAll);
