import { existsSync, readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';

const requiredFiles = [
  'dist/index.html',
  'dist/script.js',
  'dist/style.css',
  'dist/mascot-fallback.js',
  'dist/mascot-fallback.css',
  'dist/assets/hearts.jpg',
  'dist/audio/hypnotic.mp3',
];

for (const file of requiredFiles) {
  assert.ok(existsSync(file), 'Missing production file: ' + file);
}

const html = readFileSync('dist/index.html', 'utf8');
assert.match(html, /assets\/index-[^"]+\.js/, 'React bundle is not linked from built HTML');
assert.match(html, /mascot-fallback\.js/, 'Fallback runtime is not linked');
assert.match(html, /mascot-fallback\.css/, 'Fallback styles are not linked');

const fallback = readFileSync('dist/mascot-fallback.js', 'utf8');
assert.match(fallback, /Math\.atan2/, 'Fallback eye tracking is missing');
assert.match(fallback, /reactToSlide/, 'Fallback slide reactions are missing');
assert.match(fallback, /scheduleWander/, 'Fallback wandering is missing');

console.log('Production output verified: React bundle, reactive fallback, gallery and audio assets are present.');
