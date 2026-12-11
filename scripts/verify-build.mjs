import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { strict as assert } from 'node:assert';

const requiredFiles = [
  'dist/index.html',
  'dist/assets/hearts.jpg',
  'dist/audio/hypnotic.mp3',
  'dist/audio/High-On-You.mp3',
];

for (const file of requiredFiles) {
  assert.ok(existsSync(file), 'Missing production file: ' + file);
}

const html = readFileSync('dist/index.html', 'utf8');
assert.match(html, /assets\/index-[^"]+\.js/, 'React mascot bundle is not linked from built HTML');
assert.match(html, /assets\/script-[^"]+\.js/, 'Main interaction runtime was not bundled by Vite');
assert.match(html, /assets\/mascot-fallback-[^"]+\.js/, 'Fallback mascot runtime was not bundled by Vite');
assert.match(html, /would you[\s\S]{0,50}be my girlfriend/i, 'The proposal question is missing');
assert.match(html, /proposalYes[\s\S]*proposalMaybe[\s\S]*proposalNo/, 'All three response choices must be present');
assert.doesNotMatch(html, /happy birthday|birthday edition|11 december/i, 'Old birthday messaging remains in the page');
assert.doesNotMatch(html, /<script src="(?:\.\/)?script\.js/, 'The unbundled classic interaction script is still linked');
assert.doesNotMatch(html, /<script src="(?:\.\/)?mascot-fallback\.js/, 'The unbundled classic fallback script is still linked');

const cssFiles = readdirSync('dist/assets').filter((file) => file.endsWith('.css'));
assert.ok(cssFiles.length > 0, 'No compiled CSS bundle was emitted');
const bundledCss = cssFiles.map((file) => readFileSync('dist/assets/' + file, 'utf8')).join('\n');
assert.match(bundledCss, /\.ym-static-mascot\b/, 'Reactive fallback styles are not in the CSS bundle');
assert.match(bundledCss, /\.proposal-answers\b/, 'Proposal answer styles are missing');

const jsFiles = readdirSync('dist/assets').filter((file) => file.endsWith('.js'));
assert.ok(jsFiles.length >= 3, 'Expected separate bundles for the page, mascot, and fallback runtime');
const bundledJs = jsFiles.map((file) => readFileSync('dist/assets/' + file, 'utf8')).join('\n');
assert.match(bundledJs, /proposalYes/, 'Proposal answer handler is missing from production JS');
assert.match(bundledJs, /goToProposal/, 'Proposal navigation handler is missing from production JS');
assert.match(bundledJs, /musicBtn/, 'Music controls are missing from production JS');
assert.match(bundledJs, /the little note begins/, 'Mascot slide reactions are missing from production JS');
assert.match(bundledJs, /Math\.atan2/, 'Fallback eye tracking is missing from production JS');

console.log('Production browser bundles verified: proposal interactions, music player, React mascot, and fallback mascot are all included.');
