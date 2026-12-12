// Bundles a TypeScript file with esbuild and imports the result (so tests can exercise real .ts sources
// without a separate test runner). Works in CI (esbuild comes with Vite) and in the offline sandbox.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import { join, resolve, basename } from 'node:path';

const here = createRequire(import.meta.url);
const FALLBACK_ROOT = '/opt/npm-tools/node_modules';

function loadEsbuild() {
  try { return here('esbuild'); } catch { return createRequire(join(FALLBACK_ROOT, 'x.js'))('esbuild'); }
}

export async function importTs(entry, { external = [] } = {}) {
  const esbuild = loadEsbuild();
  const out = join(tmpdir(), `bundle-${basename(entry)}-${process.pid}.mjs`);
  await esbuild.build({
    entryPoints: [resolve(entry)],
    bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'silent',
    nodePaths: [FALLBACK_ROOT, ...(process.env.NODE_PATH?.split(':') ?? [])], external,
  });
  return import(pathToFileURL(out).href + `?t=${Date.now()}`);
}
