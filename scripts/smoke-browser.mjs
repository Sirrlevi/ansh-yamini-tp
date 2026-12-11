import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Window } from 'happy-dom';

const html = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8');
const script = await readFile(new URL('../script.js', import.meta.url), 'utf8');
const storyCss = await readFile(new URL('../style.css', import.meta.url), 'utf8');
const mascotCss = await readFile(new URL('../mascot-react/mascot.css', import.meta.url), 'utf8');
const fallbackCss = await readFile(new URL('../mascot-fallback.css', import.meta.url), 'utf8');

assert.match(storyCss, /\.slide button:not\(\.falling-heart\)[\s\S]*?z-index:\s*21;/, 'Slide buttons must be above the mascot without breaking falling-heart positioning');
assert.match(storyCss, /\.slide \.falling-heart\s*\{\s*z-index:\s*22;/, 'Game hearts must stay absolutely positioned above the mascot');
assert.match(mascotCss, /\.ym-mascot-fixed\s*\{[^}]*z-index:\s*20;/, 'React mascot must stay below page controls');
assert.match(fallbackCss, /\.ym-static-mascot\s*\{[^}]*z-index:\s*20;/, 'Fallback mascot must stay below page controls');
assert.match(storyCss, /\.story-controls\s*\{[^}]*z-index:\s*35;/, 'Story navigation must stay above mascot');
const names = JSON.parse(await readFile(new URL('../names.json', import.meta.url), 'utf8'));
assert.deepEqual(Object.keys(names).sort(), ['credits', 'proposalFor', 'proposedBy'], 'names.json must contain only the three name fields');
const testNames = {
  proposedBy: names.proposedBy + ' Test',
  proposalFor: names.proposalFor + ' Test',
  credits: names.credits + ' Test',
};
const inertHtml = html
  .replace(/<script\b[\s\S]*?<\/script>/gi, '')
  .replace(/<link\b(?=[^>]*rel=["']stylesheet["'])[^>]*>/gi, '');

const window = new Window({ url: 'https://proposal.test/' });
window.document.write(inertHtml);
window.document.close();

const slideTrack = window.document.getElementById('slides');
Object.defineProperty(slideTrack, 'clientWidth', { configurable: true, value: 390 });

window.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {} });
window.requestAnimationFrame = (callback) => window.setTimeout(() => callback(window.performance.now() + 5000), 0);
window.cancelAnimationFrame = (id) => window.clearTimeout(id);
window.Element.prototype.animate = function () {
  return { onfinish: null, cancel() {}, play() {} };
};
window.HTMLElement.prototype.scrollTo = function (options, y) {
  const left = typeof options === 'object' && options !== null ? options.left : options;
  this.scrollLeft = Number(left || 0);
  this.dispatchEvent(new window.Event('scroll'));
};
window.HTMLCanvasElement.prototype.getContext = function () {
  const gradient = { addColorStop() {} };
  return {
    fillStyle: '',
    font: '',
    textAlign: '',
    createLinearGradient: () => gradient,
    fillRect() {},
    fillText() {},
    beginPath() {},
    arc() {},
    fill() {},
    getImageData: () => ({ data: new Uint8ClampedArray(256) }),
  };
};
window.HTMLMediaElement.prototype.load = function () {};
Object.defineProperty(window.HTMLMediaElement.prototype, 'paused', {
  configurable: true,
  get() { return this.__playing !== true; },
});
window.HTMLMediaElement.prototype.play = function () {
  this.__playing = true;
  this.dispatchEvent(new window.Event('play'));
  return Promise.resolve();
};
window.HTMLMediaElement.prototype.pause = function () {
  this.__playing = false;
  this.dispatchEvent(new window.Event('pause'));
};
class FakeAudioContext {
  currentTime = 0;
  destination = {};
  createOscillator() {
    return {
      type: 'sine',
      frequency: { value: 0 },
      connect() {},
      start() {},
      stop() {},
    };
  }
  createGain() {
    return {
      gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
      connect() {},
    };
  }
  close() { return Promise.resolve(); }
}
window.AudioContext = FakeAudioContext;
window.fetch = async () => ({
  ok: true,
  json: async () => [
    { type: 'file', name: 'High-On-You.mp3', download_url: 'https://audio.test/High-On-You.mp3' },
    { type: 'file', name: 'hypnotic.mp3', download_url: 'https://audio.test/hypnotic.mp3' },
  ],
});

const errors = [];
window.addEventListener('error', (event) => errors.push(event.error || event.message));
const scriptBody = script.replace(/^import proposalNames from ['"]\.\/names\.json['"];?\s*/m, '');
assert.notEqual(scriptBody, script, 'The proposal script must import names.json');
window.eval('const proposalNames = ' + JSON.stringify(testNames) + ';\n' + scriptBody);

const wait = (ms = 0) => new Promise((resolve) => window.setTimeout(resolve, ms));
await wait(0);

assert.equal(window.document.title, 'A little question for ' + testNames.proposalFor + ' ♡', 'The page title should use proposalFor from the config');
assert.equal(window.document.getElementById('ogImageAlt').content, 'A little note for ' + testNames.proposalFor, 'Social image alt text should use proposalFor');
assert.ok([...window.document.querySelectorAll('.selected-name')].every(node => node.textContent === testNames.proposalFor), 'All recipient-name slots should update from the config');
assert.ok([...window.document.querySelectorAll('.proposed-by-name')].every(node => node.textContent === testNames.proposedBy), 'All proposer-name slots should update from the config');
assert.ok([...window.document.querySelectorAll('.credits-name')].every(node => node.textContent === testNames.credits), 'All creator-credit slots should update from the config');
assert.match(window.document.querySelector('.creator-credit')?.textContent || '', /Designed, built & coded by/, 'The creator credit should be visible');

const get = (id) => {
  const element = window.document.getElementById(id);
  assert.ok(element, 'Expected #' + id + ' to exist');
  return element;
};

get('start').click();
assert.equal(get('slides').hidden, false, 'Start button should reveal the story');
assert.equal(get('storyControls').hidden, false, 'Start button should reveal navigation');
assert.equal(get('topbar').hidden, false, 'Start button should reveal the top bar');
await wait(0);
assert.notEqual(get('bgm').getAttribute('src'), null, 'The opening tap should select a soundtrack');
assert.equal(get('bgm').paused, false, 'The opening tap should start music');

get('next').click();
assert.equal(get('currentPage').textContent, '02', 'Next navigation should advance to page 2');
assert.equal(slideTrack.scrollLeft, 390, 'Next navigation must scroll the horizontal story container');
get('prev').click();
assert.equal(get('currentPage').textContent, '01', 'Previous navigation should return to page 1');
assert.equal(slideTrack.scrollLeft, 0, 'Previous navigation must return the story container to the first page');
get('pageDots').querySelectorAll('.page-dot')[3].click();
assert.equal(get('currentPage').textContent, '04', 'Page dots should navigate to their selected page');
assert.equal(slideTrack.scrollLeft, 1170, 'Page dots must scroll the story container to the selected page');
slideTrack.scrollLeft = 780;
slideTrack.dispatchEvent(new window.Event('scroll'));
await wait(0);
assert.equal(get('currentPage').textContent, '03', 'Manual horizontal swipes should update the current page');

get('musicBtn').click();
assert.equal(get('songMenu').hidden, false, 'Music button should open the song menu');
await wait(0);
assert.ok(window.document.querySelector('.song-option'), 'The playlist should render available songs');
get('musicToggle').click();
assert.equal(get('bgm').paused, true, 'Music toggle should pause playback');
get('musicToggle').click();
assert.equal(get('bgm').paused, false, 'Music toggle should resume playback');

const compliment = window.document.querySelector('.compliment-card');
assert.ok(compliment, 'Compliment cards should be created');
compliment.click();
assert.equal(compliment.getAttribute('aria-pressed'), 'true', 'Compliment cards should respond to taps');

get('balloon').click();
await wait(360);
assert.equal(get('balloonReveal').hidden, false, 'The letter should reveal after tapping it');

const noteButton = window.document.querySelector('.envelope-button');
assert.ok(noteButton, 'Personal note envelopes should be created');
noteButton.click();
assert.notEqual(get('noteReveal').textContent, 'There’s no rush. Read these whenever you like.', 'Opening an envelope should reveal its note');

const galleryButton = window.document.querySelector('.gallery-button');
assert.ok(galleryButton, 'Gallery buttons should be created');
galleryButton.click();
assert.equal(get('lightbox').hidden, false, 'Gallery taps should open the image preview');
get('closeLightbox').click();
assert.equal(get('lightbox').hidden, true, 'The image preview should close');

get('measure').click();
await wait(0);
assert.match(get('meterCopy').textContent, /yes, a maybe, or a no/i, 'The reassurance control should update its message');

get('goToProposal').click();
assert.equal(get('currentPage').textContent, '10', 'Proposal shortcut should reach the final question');

get('proposalYes').click();
assert.match(get('proposalResponse').textContent, /plan something nice/i, 'Yes should display its own response');
get('proposalMaybe').click();
assert.match(get('proposalResponse').textContent, /take all the time/i, 'Maybe should display its own response');
get('proposalNo').click();
assert.match(get('proposalResponse').textContent, /respect how you feel/i, 'No should display its own response');

get('lastNote').click();
await wait(0);
get('replay').click();
assert.equal(get('currentPage').textContent, '01', 'Replay should return to the opening page');

assert.deepEqual(errors, [], 'Unexpected browser runtime errors: ' + errors.join('; '));
window.happyDOM.abort();
window.close();

console.log('Browser smoke test passed: navigation, soundtrack, music controls, cards, letter reveal, notes, gallery, reassurance and all proposal answers.');
