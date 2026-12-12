import { BASE as base, chromium, devices, reporter } from './pw.mjs';
const { ok, finish } = reporter();
const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['Pixel 7'] });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(String(e))); page.on('console', m => { if (m.type()==='error') errors.push(m.text()); });
await page.goto(base + '/demo'); await page.waitForSelector('#start');
ok('intro shows creator credit', (await page.locator('.intro-credit').innerText()) === 'Designed & built by Neeraj.');
ok('recipient + proposer from names.json', (await page.locator('.selected-name').first().innerText()) === 'Priya');
await page.tap('#start'); await page.waitForSelector('#slides:not([hidden])');
ok('11 slides + 11 dots', (await page.locator('.slide').count()) === 11 && (await page.locator('.page-dot').count()) === 11);
const cur = async () => (await page.locator('#currentPage').innerText());
await page.tap('#next'); await page.waitForTimeout(700); ok('next button (tap) advances', (await cur()) === '02', await cur());
await page.tap('#prev'); await page.waitForTimeout(700); ok('prev button (tap) goes back', (await cur()) === '01', await cur());
await page.locator('.page-dot').nth(4).tap(); await page.waitForTimeout(800); ok('dot navigation', (await cur()) === '05', await cur());
// mascot must not block controls: element at the centre of every nav control is the control itself
await page.waitForTimeout(1500);
for (const sel of ['#prev', '#next', '#musicBtn', '.page-dot >> nth=3']) {
  const hit = await page.locator(sel).evaluate(el => { const r = el.getBoundingClientRect(); const t = document.elementFromPoint(r.x + r.width/2, r.y + r.height/2); return el === t || el.contains(t); });
  ok('hit-test ' + sel, hit);
}
ok('mascot present in DOM', (await page.locator('#yamini-mascot-root .ym-mascot-fixed, #yamini-mascot-root .ym-static-mascot').count()) > 0);
const box = await page.locator('#yamini-mascot-root > *').first().boundingBox(); ok('mascot visible (non-zero box, inside viewport)', box && box.width > 40 && box.height > 40, JSON.stringify(box));
ok('exactly one mascot', (await page.locator('#yamini-mascot-root .ym-mascot-fixed, #yamini-mascot-root .ym-static-mascot').count()) === 1);
// music menu
await page.tap('#musicBtn'); await page.waitForSelector('#songMenu:not([hidden])'); ok('music menu lists 2 songs', (await page.locator('.song-option').count()) === 2);
await page.locator('.song-option').nth(1).tap(); await page.waitForTimeout(400); ok('selecting a song updates now-playing', (await page.locator('#nowPlaying').innerText()) === 'Hypnotic');
if (await page.locator('#songMenu').isVisible()) await page.tap('#closeSongMenu');
// compliments
await page.locator('.page-dot').nth(2).tap(); await page.waitForTimeout(800);
await page.locator('.compliment-card').first().tap(); ok('compliment card flips', (await page.locator('.compliment-card').first().getAttribute('aria-pressed')) === 'true');
// letter
await page.locator('.page-dot').nth(3).tap(); await page.waitForTimeout(800);
await page.locator('#balloon').tap({ force: true }); await page.waitForSelector('#balloonReveal:not([hidden])'); ok('letter opens', true);
// game
await page.locator('.page-dot').nth(4).tap(); await page.waitForTimeout(900);
let caught = 0; for (let i = 0; i < 40 && caught < 10; i++) { const h = page.locator('.falling-heart').first(); if (await h.count()) { try { await h.tap({ timeout: 800, force: true }); } catch {} } await page.waitForTimeout(250); caught = Number(await page.locator('#caught').innerText()); }
ok('heart game: caught 10', caught >= 10, String(caught));
// scratch
await page.locator('.page-dot').nth(5).tap(); await page.waitForTimeout(800);
const c = await page.locator('#scratchCanvas').boundingBox();
await page.mouse.move(c.x + 5, c.y + 5); await page.mouse.down();
for (let y = c.y + 10; y < c.y + c.height; y += 22) { await page.mouse.move(c.x + 5, y, { steps: 2 }); await page.mouse.move(c.x + c.width - 5, y, { steps: 12 }); }
await page.mouse.up(); await page.waitForTimeout(300);
ok('scratch card reveals', (await page.locator('#scratchCanvas').getAttribute('class')).includes('is-cleared'));
// gallery
await page.locator('.page-dot').nth(6).tap(); await page.waitForTimeout(800);
ok('gallery shows 5 images', (await page.locator('.gallery-button').count()) === 5);
await page.locator('.gallery-button').first().tap(); ok('lightbox opens', await page.locator('#lightbox').isVisible()); await page.tap('#closeLightbox');
// notes
await page.locator('.page-dot').nth(7).tap(); await page.waitForTimeout(800);
await page.locator('.envelope-button').nth(1).tap(); ok('note reveals text', (await page.locator('#noteReveal').innerText()).includes('reasons'));
// meter -> finale
await page.locator('.page-dot').nth(8).tap(); await page.waitForTimeout(800);
await page.tap('#goToProposal'); await page.waitForTimeout(900); ok('go to proposal', (await cur()) === '10', await cur());
for (const [id, text] of [['#proposalYes','smile'],['#proposalMaybe','time you need'],['#proposalNo','honest']]) {
  await page.tap(id); await page.waitForTimeout(150); const t = await page.locator('#proposalResponse').innerText(); ok('answer ' + id, t.toLowerCase().includes(text), t.slice(0,40));
}
await page.tap('#lastNote'); await page.waitForTimeout(900); ok('last slide', (await cur()) === '11');
ok('last slide shows immutable credit', (await page.locator('.slide-last .creator-credit').innerText()) === 'Designed & built by Neeraj.');
const real = errors.filter(e => !/ERR_TUNNEL_CONNECTION_FAILED/.test(e)); ok('no page errors (ignoring blocked Google Fonts)', real.length === 0, real.slice(0,3).join(' | '));
await browser.close();
process.exit(finish() ? 1 : 0);
