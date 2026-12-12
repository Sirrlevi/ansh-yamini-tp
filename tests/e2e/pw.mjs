// Loads Playwright from the project, or (offline sandboxes) from a global tools folder.
import { createRequire } from 'node:module';
let pw;
try { pw = createRequire(import.meta.url)('playwright'); }
catch { pw = createRequire('/opt/npm-tools/node_modules/x.js')('playwright'); }
export const { chromium, devices } = pw;
export const BASE = process.env.BASE ?? 'http://localhost:4173';
export function reporter() {
  const results = [];
  const ok = (name, cond, extra = '') => { results.push([name, !!cond]); console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${cond ? '' : ' ' + extra}`); };
  const finish = () => { const failed = results.filter((r) => !r[1]).length; console.log(`\n${results.length - failed}/${results.length} passed`); return failed; };
  return { ok, finish };
}
