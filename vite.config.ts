import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';

const projectRoot = fileURLToPath(new URL('.', import.meta.url));

/** Dev / preview servers: map pretty URLs to the three HTML entries (same rules as public/_redirects in production). */
function routeRewrites(): Plugin {
  const rewrite = (url = '') => {
    const path = url.split('?')[0];
    if (path === '/demo') return '/demo.html' + url.slice(path.length);
    if (/^\/p\/[^/]+\/?$/.test(path)) return '/p.html' + url.slice(path.length);
    return url;
  };
  const middleware = (req: { url?: string }, _res: unknown, next: () => void) => {
    req.url = rewrite(req.url);
    next();
  };
  return {
    name: 'route-rewrites',
    configureServer: (server) => void server.middlewares.use(middleware),
    configurePreviewServer: (server) => void server.middlewares.use(middleware),
  };
}

/**
 * The classic story builds gallery image URLs for the built-in stickers at runtime (/assets/<name>.jpg) and the
 * personal demo plays /audio/*. Those folders are copied as-is. Also writes Cloudflare Pages `_headers`
 * with a CSP that names this project's Supabase origin.
 */
function copyMediaAndHeaders(supabaseUrl: string, outDir: string): Plugin {
  return {
    name: 'copy-media-and-headers',
    closeBundle() {
      const outputDir = resolve(projectRoot, outDir);
      mkdirSync(outputDir, { recursive: true });
      for (const directory of ['assets', 'audio']) {
        const source = resolve(projectRoot, directory);
        if (existsSync(source)) cpSync(source, resolve(outputDir, directory), { recursive: true });
      }
      const supabase = supabaseUrl ? new URL(supabaseUrl).origin : '';
      const csp = [
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com",
        `img-src 'self' data: blob: ${supabase}`.trim(),
        `media-src 'self' blob: ${supabase}`.trim(),
        `connect-src 'self' ${supabase}`.trim(),
        "frame-ancestors 'self'",
        "base-uri 'self'",
        "form-action 'self'",
        "object-src 'none'",
      ].join('; ');
      const common = [
        'X-Content-Type-Options: nosniff',
        'Referrer-Policy: strict-origin-when-cross-origin',
        'Permissions-Policy: camera=(self), microphone=(), geolocation=()',
        'X-Frame-Options: SAMEORIGIN',
        `Content-Security-Policy: ${csp}`,
      ];
      const headers = [
        '/*',
        ...common.map((h) => '  ' + h),
        '/p/*',
        '  Cache-Control: no-store',
        '  X-Robots-Tag: noindex, nofollow, noarchive',
        '  Referrer-Policy: no-referrer',
        '/dashboard',
        '  X-Robots-Tag: noindex',
        '/editor/*',
        '  X-Robots-Tag: noindex',
        '/assets/*',
        '  Cache-Control: public, max-age=31536000, immutable',
        '',
      ].join('\n');
      writeFileSync(resolve(outputDir, '_headers'), headers);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, projectRoot, 'VITE_');
  // E2E_MOCK=1 (tests only): swap the Supabase client for an in-memory mock and build into dist-e2e.
  const e2e = process.env.E2E_MOCK === '1';
  const outDir = e2e ? 'dist-e2e' : 'dist';
  return {
    base: '/',
    publicDir: 'public',
    resolve: e2e ? { alias: { '@supabase/supabase-js': resolve(projectRoot, 'tests/e2e/supabase-mock.js') } } : {},
    plugins: [react(), routeRewrites(), copyMediaAndHeaders(env.VITE_SUPABASE_URL ?? '', outDir)],
    build: {
      outDir,
      emptyOutDir: true,
      sourcemap: false,
      target: 'es2020',
      rollupOptions: {
        input: {
          main: resolve(projectRoot, 'index.html'),
          demo: resolve(projectRoot, 'demo.html'),
          p: resolve(projectRoot, 'p.html'),
        },
      },
    },
  };
});
