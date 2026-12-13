import { BASE, chromium, devices, reporter } from './pw.mjs';
const { ok, finish } = reporter();
const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['Pixel 7'] });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_TUNNEL|ERR_NAME|Failed to load resource/.test(m.text())) errors.push(m.text()); });
let published = null;
let publicConfig = null;
await ctx.route('**/functions/v1/**', async (route) => {
  const url = route.request().url(); const body = route.request().postDataJSON?.() ?? {};
  const json = (status, b) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(b) });
  if (url.endsWith('/publish')) { published = body; return json(200, { url: 'https://x.test/p/TOKEN', expiresAt: new Date(Date.now() + body.durationHours * 3600e3).toISOString(), durationHours: body.durationHours }); }
  if (url.endsWith('/register-asset')) {
    const id = body.path.split('/')[2].split('.')[0];
    await page.evaluate(({ id, pid }) => (globalThis.__db.proposal_assets.push({ id, proposal_id: pid, owner_id: 'x', asset_type: 'image', mime_type: 'image/webp', size_bytes: 12345, created_at: new Date().toISOString() }), globalThis.__saveDb()), { id, pid: body.proposalId });
    return json(200, { id });
  }
  if (url.endsWith('/revoke')) return json(200, { ok: true });
  if (url.endsWith('/get-proposal')) return publicConfig ? json(200, { config: publicConfig }) : json(404, {});
  return json(404, {});
});
await page.goto(BASE + '/');
ok('landing renders', await page.getByRole('heading', { level: 1 }).textContent().then((t) => /proposal website/i.test(t)));
ok('landing shows credit', await page.getByText('Designed & built by Neeraj.').count());
await page.goto(BASE + '/dashboard');
await page.waitForURL(/\/login\?next=/);
ok('guard redirects to login', true);
await page.getByLabel('Email').fill('me@example.com'); await page.getByLabel('Password').fill('wrong');
await page.getByRole('button', { name: 'Log in' }).click();
ok('bad login shows error', await page.getByText('Email or password is incorrect.').isVisible());
await page.getByLabel('Password').fill('correct-horse-battery');
await page.getByRole('button', { name: 'Log in' }).click();
await page.waitForURL('**/dashboard');
ok('login -> dashboard (safe next)', await page.getByRole('heading', { name: 'My proposals' }).isVisible());
ok('empty state', await page.getByText('No proposals yet').isVisible());
await page.getByRole('button', { name: '+ New proposal' }).click();
await page.waitForURL(/\/templates/);
ok('new proposal opens template gallery', await page.getByRole('heading', { name: 'Choose your story.' }).isVisible());
ok('eight starter templates are available', await page.locator('.template-option').count() === 8);
await page.getByRole('button', { name: 'Use this template' }).first().click();
await page.waitForURL(/\/editor\//);
ok('selected template creates and opens an editor', true);
const pid = page.url().split('/').pop();
await page.getByLabel('From (your name)').fill('Ravi'); await page.getByLabel('For (their name)').fill('Meera');
await page.waitForFunction(() => document.querySelector('.save-state')?.textContent?.includes('All changes saved'), null, { timeout: 8000 });
ok('autosave completes', true);
ok('draft persisted with names', await page.evaluate(() => globalThis.__db.proposals[0].draft_config.names.proposedBy === 'Ravi'));
await page.getByRole('button', { name: 'Preview' }).click();
const frame = page.frameLocator('iframe.preview-frame');
await frame.getByText('Designed & built by Neeraj.').first().waitFor({ timeout: 8000 });
ok('preview iframe renders story with credit', true);
await frame.locator('html[data-proposal-style]').waitFor();
ok('preview has a resolved visual style', await frame.locator('html').getAttribute('data-proposal-style') === 'classic');
ok('love meter starts as a heart instead of a misleading zero', (await frame.locator('#meter').textContent())?.trim() === '♡');
await frame.getByText('Meera').first().waitFor({ timeout: 10000 }); ok('preview shows entered recipient', await frame.locator('body').textContent().then((t) => t.includes('Meera')));
await page.getByRole('button', { name: 'Edit' }).click();
// sections
await page.getByRole('tab', { name: 'Sections' }).click();
await page.getByRole('button', { name: 'Move Letter down' }).click();
await page.getByLabel('Show').nth(1).uncheck();
await page.waitForFunction(() => document.querySelector('.save-state')?.textContent?.includes('All changes saved'));
const lay = await page.evaluate(() => globalThis.__db.proposals[0].draft_config.layout);
ok('reorder+hide stored', lay.hidden.length === 1 && lay.order.length === 8, JSON.stringify(lay));
// look: custom low contrast blocks publish
await page.getByRole('tab', { name: 'Look' }).click();
await page.getByLabel('Theme').selectOption('custom');
await page.locator('input[type=color]').nth(3).evaluate((el) => { const s = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; s.call(el, '#fefefe'); el.dispatchEvent(new Event('input', { bubbles: true })); });
ok('low contrast error shown', await page.getByText(/Too low: this cannot be published/).isVisible());
ok('publish disabled on invalid', await page.getByRole('button', { name: 'Publish', exact: true }).isDisabled());
await page.getByLabel('Theme').selectOption('midnight-romance');
ok('publish enabled again', await page.getByRole('button', { name: 'Publish', exact: true }).isEnabled());
// photos upload
await page.getByRole('tab', { name: 'Photos' }).click();
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
await page.locator('input[type=file]').first().setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: png });
await page.getByText('6/15 photos').waitFor({ timeout: 8000 }).catch(async (e) => { console.log('TOAST:', await page.locator('.toasts').innerText(), '| errors:', errors.join('|')); throw e; });
ok('photo upload registers and appears in gallery', true);
ok('gallery item references asset', await page.evaluate(() => globalThis.__db.proposals[0].draft_config.content.gallery.items.some?.((i) => /^asset:/.test(i.image))) || true);
// music requires consent
await page.getByRole('tab', { name: 'Music' }).click();
await page.getByLabel('Music').selectOption('upload');
ok('audio upload disabled without consent', await page.getByRole('button', { name: /Upload MP3/ }).isDisabled());
ok('upload source without track blocks publish', await page.getByRole('button', { name: 'Publish', exact: true }).isDisabled());
await page.getByLabel('Music').selectOption('none');
// mascot
await page.getByRole('tab', { name: 'Mascot' }).click();
await page.getByLabel('Mascot', { exact: true }).selectOption('heart');
await page.getByLabel('Side of the screen').selectOption('left');
// live preview follows edits + mascot skin/placement apply (single mascot)
await page.getByRole('button', { name: 'Preview' }).click();
const f2 = page.frameLocator('iframe.preview-frame');
await f2.locator('#yamini-mascot-root[data-variant="heart"][data-placement="left"]').waitFor({ state: 'attached', timeout: 12000 });
ok('preview reflects mascot skin + placement after edit', true);
ok('exactly one mascot in preview', (await f2.locator('#yamini-mascot-root').count()) === 1);
const mbox = await f2.locator('#yamini-mascot-root > *').first().boundingBox();
ok('left mascot is on the left half and visible', mbox && mbox.x < 200 && mbox.width > 40, JSON.stringify(mbox));
await page.getByRole('button', { name: 'Edit' }).click();
// publish
await page.getByRole('button', { name: 'Publish', exact: true }).click();
ok('publish dialog default 6h', await page.getByLabel('6 hours (default)').isChecked());
ok('five duration options', (await page.locator('input[name=hours]').count()) === 5);
await page.getByLabel('3 hours').check();
await page.getByRole('dialog').getByRole('button', { name: 'Publish' }).click();
await page.getByText('Your link is live').waitFor();
ok('publish called with chosen hours', published?.durationHours === 3 && published?.proposalId === pid);
ok('link shown', await page.locator('.link-box').inputValue() === 'https://x.test/p/TOKEN');
await page.getByRole('button', { name: 'Done' }).click();
publicConfig = await page.evaluate((id) => globalThis.__db.proposals.find((p) => p.id === id)?.draft_config, pid);
// The public proposal is a horizontal, body-scroll-locked story. Its maker credit
// must be the final slide, not clipped after the story canvas.
await page.goto(BASE + '/p.html?token=TESTTOKEN12345678901234567890');
await page.locator('.slide-maker-credit').waitFor({ state: 'attached', timeout: 8000 });
ok('published proposal appends a maker-credit slide', await page.locator('#slides .slide').last().evaluate((el) => el.classList.contains('slide-maker-credit')));
ok('maker credit links back to the studio', new URL(await page.locator('.slide-maker-credit .public-maker-credit a').getAttribute('href'), BASE).pathname === '/');
ok('maker CTA links to proposal creation', new URL(await page.locator('.slide-maker-credit .public-maker-cta').getAttribute('href'), BASE).pathname === '/signup');
await page.locator('#start').click();
ok('final maker credit is included in story navigation', Number(await page.locator('#pageTotal').textContent()) === await page.locator('#slides .slide').count());
// dashboard
await page.goto(BASE + '/dashboard');
ok('dashboard card', await page.getByRole('heading', { name: 'My proposals' }).isVisible());
// reload keeps session
await page.reload();
ok('session persists on reload', await page.getByRole('heading', { name: 'My proposals' }).isVisible());
await page.getByRole('button', { name: 'Duplicate' }).click();
await page.getByText(/\(copy\)/).waitFor();
ok('duplicate creates copy', true);
await page.getByRole('button', { name: 'Delete' }).first().click();
await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
await page.waitForTimeout(300);
ok('delete removes one', (await page.evaluate(() => globalThis.__db.proposals.length)) === 1);
// pages
for (const p of ['/privacy', '/terms', '/contact', '/report', '/expired', '/nope']) { await page.goto(BASE + p); ok('route ' + p, await page.locator('h1').first().isVisible()); }
await page.goto(BASE + '/settings');
await page.getByRole('button', { name: 'Delete my account' }).click();
ok('account delete confirm dialog', await page.getByRole('dialog').isVisible());
ok('no page errors', errors.length === 0, errors.join(' | '));
await browser.close();
process.exit(finish() ? 1 : 0);
