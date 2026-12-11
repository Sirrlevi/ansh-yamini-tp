import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

const projectRoot = fileURLToPath(new URL('.', import.meta.url));

/**
 * The page's interaction and mascot runtimes are explicit Vite module entries.
 * Only media folders are copied unchanged because the classic story code
 * builds gallery/audio URLs dynamically at runtime.
 */
function copyLegacySiteAssets(): Plugin {
  return {
    name: 'copy-story-media-assets',
    closeBundle() {
      const outputDir = resolve(projectRoot, 'dist');
      mkdirSync(outputDir, { recursive: true });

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
