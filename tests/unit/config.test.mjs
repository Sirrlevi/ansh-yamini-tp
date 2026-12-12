import test from 'node:test';
import assert from 'node:assert/strict';
import { importTs } from './helpers.mjs';

const c = await importTs('supabase/functions/_shared/config.ts');

test('default config is valid and contains no personal names', () => {
  const cfg = c.defaultConfig();
  assert.deepEqual(c.validateConfig(cfg), []);
  assert.doesNotMatch(JSON.stringify(cfg), /Priya|Neeraj|Yamini|Ansh/);
});

test('every theme preset passes the contrast rule', () => {
  for (const [name, colors] of Object.entries(c.THEME_COLORS)) {
    assert.ok(c.contrastRatio(colors.text, colors.background) >= 4.5, name);
    const cfg = c.defaultConfig();
    cfg.theme = { ...cfg.theme, preset: name, colors };
    assert.deepEqual(c.validateConfig(cfg), [], name);
  }
});

test('unknown keys (including a creator credit) are rejected', () => {
  const cfg = c.defaultConfig();
  assert.ok(c.validateConfig({ ...cfg, credit: 'Someone else' }).length > 0);
  assert.ok(c.validateConfig({ ...cfg, names: { ...cfg.names, credits: 'x' } }).length > 0);
  const t = structuredClone(cfg); t.content.last.creatorCredit = 'x';
  assert.ok(c.validateConfig(t).length > 0);
});

test('bad colours, urls and control characters are rejected', () => {
  const base = c.defaultConfig();
  let t = structuredClone(base); t.theme.colors.primary = 'red';
  assert.ok(c.validateConfig(t).length > 0);
  t = structuredClone(base); t.content.hero.image = 'https://evil.example/x.png';
  assert.ok(c.validateConfig(t).length > 0);
  t = structuredClone(base); t.content.hero.image = 'asset:../../etc/passwd';
  assert.ok(c.validateConfig(t).length > 0);
  t = structuredClone(base); t.content.hero.heading = 'hi\u0000there';
  assert.ok(c.validateConfig(t).length > 0);
  t = structuredClone(base); t.names.recipient = '   ';
  assert.ok(c.validateConfig(t).length > 0);
});

test('low contrast text is rejected', () => {
  const t = c.defaultConfig(); t.theme.colors.text = '#fffaf8';
  assert.ok(c.validateConfig(t).some((m) => /contrast/i.test(m)));
});

test('gallery is capped at 15 and layout rejects duplicates', () => {
  const t = c.defaultConfig();
  t.content.gallery.items = Array.from({ length: 16 }, () => ({ image: 'builtin:hearts', caption: '', focalX: 50, focalY: 50 }));
  assert.ok(c.validateConfig(t).length > 0);
  const d = c.defaultConfig(); d.layout.order = ['game', 'game'];
  assert.ok(c.validateConfig(d).length > 0);
});

test('section order keeps hero first and finale/last at the end', () => {
  const cfg = c.defaultConfig();
  cfg.layout.order = ['gallery', 'game'];
  cfg.layout.hidden = ['notes'];
  const ids = c.resolveSectionOrder(cfg.layout).map((s) => s.id);
  assert.equal(ids[0], 'hero');
  assert.deepEqual(ids.slice(-2), ['finale', 'last']);
  assert.equal(ids.length, 11);
  assert.equal(c.resolveSectionOrder(cfg.layout).find((s) => s.id === 'notes').hidden, true);
});

test('asset collection and pruning', () => {
  const id = '123e4567-e89b-12d3-a456-426614174000';
  const cfg = c.defaultConfig();
  cfg.content.hero.image = `asset:${id}`;
  cfg.content.gallery.items.push({ image: `asset:${id}`, caption: '', focalX: 1, focalY: 1 });
  assert.deepEqual(c.collectAssetIds(cfg), [id]);
  const pruned = c.pruneMissingAssets(cfg, new Set());
  assert.equal(pruned.content.hero.image, null);
  assert.equal(pruned.content.gallery.items.length, 5);
  assert.deepEqual(c.validateConfig(pruned), []);
});
