import { existsSync, readFileSync, readdirSync } from 'node:fs';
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
assert.match(html, /would you[\s\S]{0,50}be my girlfriend/i, 'The proposal question is missing');
assert.match(html, /proposalYes[\s\S]*proposalMaybe[\s\S]*proposalNo/, 'All three response choices must be present');
assert.doesNotMatch(html, /happy birthday|birthday edition|11 december/i, 'Old birthday messaging remains in the page');

const cssFiles = readdirSync('dist/assets').filter((file) => file.endsWith('.css'));
assert.ok(cssFiles.length > 0, 'No compiled CSS bundle was emitted');
const bundledCss = cssFiles.map((file) => readFileSync('dist/assets/' + file, 'utf8')).join('\n');
assert.match(bundledCss, /\.ym-static-mascot\b/, 'Reactive fallback styles are not in the CSS bundle');
assert.match(bundledCss, /\.proposal-answers\b/, 'Proposal answer styles are missing');

const fallback = readFileSync('dist/mascot-fallback.js', 'utf8');
assert.match(fallback, /Math\.atan2/, 'Fallback eye tracking is missing');
assert.match(fallback, /reactToSlide/, 'Fallback slide reactions are missing');
assert.match(fallback, /scheduleWander/, 'Fallback wandering is missing');

const script = readFileSync('dist/script.js', 'utf8');
assert.match(script, /\$\$\('\.selected-name'\)\.forEach/, 'Name update must iterate the full selected-name collection');
assert.doesNotMatch(script, /(?<!\$)\$\('\.selected-name'\)\.forEach/, 'Single-element querySelector cannot be used with forEach');
for (const id of ['proposalYes', 'proposalMaybe', 'proposalNo', 'goToProposal']) {
  assert.ok(script.includes(id), 'Proposal interaction missing from script: ' + id);
}

console.log('Production output verified: proposal page, all answer actions, mascot runtimes, gallery and audio assets are present.');
