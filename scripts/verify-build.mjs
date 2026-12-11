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
const names = JSON.parse(readFileSync('names.json', 'utf8'));
assert.deepEqual(Object.keys(names).sort(), ['credits', 'proposedBy', 'proposalFor'], 'names.json must contain exactly three fields');
for (const field of ['proposedBy', 'proposalFor', 'credits']) {
  assert.equal(typeof names[field], 'string', 'names.json field must be a string: ' + field);
  assert.ok(names[field].trim(), 'names.json field cannot be blank: ' + field);
}
assert.match(html, /assets\/index-[^"]+\.js/, 'React mascot bundle is not linked from built HTML');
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
assert.ok(jsFiles.some((file) => /^index-.+\.js$/.test(file)), 'The browser entry bundle is missing');
const bundledJs = jsFiles.map((file) => readFileSync('dist/assets/' + file, 'utf8')).join('\n');
assert.match(bundledJs, /proposalYes/, 'Proposal answer handler is missing from production JS');
assert.match(bundledJs, /goToProposal/, 'Proposal navigation handler is missing from production JS');
assert.match(bundledJs, /musicBtn/, 'Music controls are missing from production JS');
assert.match(bundledJs, /the little note begins/, 'Mascot slide reactions are missing from production JS');
assert.match(bundledJs, /Math\.atan2/, 'Fallback eye tracking is missing from production JS');

console.log('Production browser bundles verified: proposal interactions, music player, React mascot, and fallback mascot are all included.');
