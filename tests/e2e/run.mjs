// Builds the site with the Supabase client replaced by an in-memory mock (E2E_MOCK=1), serves it with
// `vite preview`, then runs the browser tests (Chromium, Pixel 7 emulation). Edge Functions are
// intercepted per-test with Playwright routes, so no backend is needed.
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';

const PORT = process.env.PORT ?? '4173';
const env = { ...process.env, E2E_MOCK: '1', VITE_SUPABASE_URL: 'http://localhost:9999', VITE_SUPABASE_ANON_KEY: 'anon', BASE: `http://localhost:${PORT}` };
const run = (cmd, args) => spawnSync(cmd, args, { stdio: 'inherit', env, shell: process.platform === 'win32' });

if (run('npx', ['vite', 'build']).status !== 0) process.exit(1);
const server = spawn('npx', ['vite', 'preview', '--port', PORT, '--strictPort', '--outDir', 'dist-e2e'], { env, stdio: 'inherit' });
let code = 0;
try {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(env.BASE + '/')).ok) break; } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 500)); }
  for (const file of ['tests/e2e/demo.test.mjs', 'tests/e2e/platform.test.mjs']) {
    console.log(`\n=== ${file}`);
    if (run('node', [file]).status !== 0) code = 1;
  }
} finally {
  server.kill();
  await Promise.race([once(server, 'exit'), new Promise((r) => setTimeout(r, 2000))]);
}
process.exit(code);
