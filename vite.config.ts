import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

const projectRoot = fileURLToPath(new URL('.', import.meta.url));

/**
 * The birthday story predates Vite and loads several assets by relative URL
 * from its classic script.js file. Copy those unchanged into dist so the
 * React mascot can be bundled without rewriting the existing story logic.
 */
function copyLegacySiteAssets(): Plugin {
  return {
    name: 'copy-legacy-birthday-assets',
    closeBundle() {
      const outputDir = resolve(projectRoot, 'dist');
      mkdirSync(outputDir, { recursive: true });

      for (const file of [
        'script.js',
        'style.css',
        'mascot-fallback.js',
        'mascot-fallback.css',
        'favicon.ico',
        'favicon-32.png',
        'favicon-192.png',
        'apple-touch-icon.png',
      ]) {
        const source = resolve(projectRoot, file);
        if (existsSync(source)) cpSync(source, resolve(outputDir, file));
      }

      for (const directory of ['assets', 'audio']) {
        const source = resolve(projectRoot, directory);
        if (existsSync(source)) {
          cpSync(source, resolve(outputDir, directory), { recursive: true });
        }
      }
    },
  };
}

export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [react(), copyLegacySiteAssets()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
    target: 'es2020',
  },
});
