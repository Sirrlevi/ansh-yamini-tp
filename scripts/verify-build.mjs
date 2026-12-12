// Post-build sanity checks on dist/. Run after `npm run build`.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const dist = process.argv[2] ?? 'dist';
const failures = [];
const check = (name, cond, extra = '') => { if (!cond) failures.push(`${name} ${extra}`); console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}`); };
const read = (f) => readFileSync(join(dist, f), 'utf8');
const walk = (dir) => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? walk(p) : [p]; });

for (const f of ['index.html', 'demo.html', 'p.html', '_redirects', '_headers', 'robots.txt']) check(`dist/${f} exists`, existsSync(join(dist, f)));
for (const f of ['assets/hearts.jpg', 'audio/High-On-You.mp3']) check(`dist/${f} exists`, existsSync(join(dist, f)));

check('p.html is noindex', /noindex/.test(read('p.html')));
check('demo.html is noindex', /noindex/.test(read('demo.html')));
check('_redirects routes /p/* to p.html', /\/p\/\*\s+\/p\.html\s+200/.test(read('_redirects')));
const headers = read('_headers');
check('CSP present', /Content-Security-Policy:/.test(headers));
check('CSP forbids inline/eval script', (() => { const d = (headers.split('\n').find((l) => l.includes('Content-Security-Policy')) ?? '').split(';').map((x) => x.trim().replace(/^Content-Security-Policy:\s*/, '')).find((x) => x.startsWith('script-src')); return d === "script-src 'self'"; })());
check('/p/* no-store + noindex header', /\/p\/\*[\s\S]*Cache-Control: no-store[\s\S]*noindex/.test(headers));

const files = walk(dist).filter((f) => /\.(js|html|css)$/.test(f));
const all = files.map((f) => readFileSync(f, 'utf8')).join('\n');
check('immutable creator credit shipped', all.includes('Designed & built by Neeraj.'));
check('no service-role key / secret names in bundles', !/SERVICE_ROLE|CLEANUP_SECRET|service_role/.test(all));
check('no JWT-shaped secrets in bundles', !/eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/.test(all));
check('no private keys in bundles', !/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(all));
check('E2E mock not shipped', !/mock-db|__saveDb/.test(all));
const big = walk(dist).filter((f) => statSync(f).size > 25 * 1024 * 1024);
check('no file over Cloudflare Pages 25 MiB limit', big.length === 0, big.join(','));

if (failures.length) { console.error(`\n${failures.length} check(s) failed`); process.exit(1); }
console.log('\nAll build checks passed.');
