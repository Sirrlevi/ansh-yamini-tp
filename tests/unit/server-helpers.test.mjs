import test from 'node:test';
import assert from 'node:assert/strict';
import { importTs } from './helpers.mjs';

const t = await importTs('supabase/functions/_shared/token.ts');
const m = await importTs('supabase/functions/_shared/media.ts');

test('tokens are 43 chars of base64url with high entropy and never repeat', () => {
  const seen = new Set();
  for (let i = 0; i < 2000; i++) {
    const token = t.generateToken();
    assert.match(token, /^[A-Za-z0-9_-]{43}$/);
    assert.ok(t.isValidTokenFormat(token));
    seen.add(token);
  }
  assert.equal(seen.size, 2000);
});

test('token hash is stable sha-256 hex and different from the token', async () => {
  const hash = await t.sha256Hex('abc');
  assert.equal(hash, 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  const token = t.generateToken();
  assert.match(await t.sha256Hex(token), /^[0-9a-f]{64}$/);
  assert.notEqual(await t.sha256Hex(token), token);
});

test('token format rejects ids, emails, short and over-long input', () => {
  for (const bad of ['', 'abc', 'a@b.c', '123e4567-e89b-12d3-a456-426614174000', 'x'.repeat(44), 'x'.repeat(42), null, 5, '../../etc/passwd'.padEnd(43, 'a')]) {
    assert.equal(t.isValidTokenFormat(bad), false, String(bad));
  }
});

test('extractToken accepts raw tokens and share URLs only', () => {
  const token = t.generateToken();
  assert.equal(t.extractToken(token), token);
  assert.equal(t.extractToken(`https://example.pages.dev/p/${token}`), token);
  assert.equal(t.extractToken(`https://example.pages.dev/p/${token}?x=1`), token);
  assert.equal(t.extractToken(`https://example.pages.dev/p.html?token=${token}`), token);
  assert.equal(t.extractToken(`/p.html?token=${token}`), token);
  assert.equal(t.extractToken('https://example.pages.dev/p/short'), null);
});

test('safeEqual', () => {
  assert.ok(t.safeEqual('secret-value', 'secret-value'));
  assert.ok(!t.safeEqual('secret-value', 'secret-valuf'));
  assert.ok(!t.safeEqual('a', 'ab'));
  assert.ok(!t.safeEqual('', 'x'));
});

const bytes = (...n) => Uint8Array.from(n);
test('magic-byte sniffing identifies the real file type', () => {
  assert.equal(m.sniffMime(bytes(0xff, 0xd8, 0xff, 0xe0, 0, 0)), 'image/jpeg');
  assert.equal(m.sniffMime(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)), 'image/png');
  assert.equal(m.sniffMime(Uint8Array.from([...'RIFF'].map((c) => c.charCodeAt(0)).concat([0, 0, 0, 0], [...'WEBP'].map((c) => c.charCodeAt(0))))), 'image/webp');
  assert.equal(m.sniffMime(Uint8Array.from([...'OggS'].map((c) => c.charCodeAt(0)))), 'audio/ogg');
  assert.equal(m.sniffMime(Uint8Array.from([...'ID3'].map((c) => c.charCodeAt(0)).concat([4, 0]))), 'audio/mpeg');
  assert.equal(m.sniffMime(bytes(0xff, 0xfb, 0x90, 0)), 'audio/mpeg');
  assert.equal(m.sniffMime(Uint8Array.from([0, 0, 0, 0x20, ...'ftypM4A '].map((c) => (typeof c === 'string' ? c.charCodeAt(0) : c)))), 'audio/mp4');
});

test('disguised files are not accepted (script / html / svg / exe renamed to .jpg)', () => {
  const enc = (s) => new TextEncoder().encode(s);
  for (const payload of ['<script>alert(1)</script>', '<svg xmlns="http://www.w3.org/2000/svg"></svg>', '<!doctype html>', 'MZ\x90\x00', 'GIF89a']) {
    assert.equal(m.sniffMime(enc(payload)), null, payload);
  }
});

test('asset paths: only <owner>/<proposal>/<asset>.<ext> is accepted', () => {
  const u = (n) => `${String(n).repeat(8)}-1111-4111-8111-${String(n).repeat(12)}`;
  assert.deepEqual(m.parseAssetPath(`${u(1)}/${u(2)}/${u(3)}.jpg`), { ownerId: u(1), proposalId: u(2), assetId: u(3), ext: 'jpg' });
  for (const bad of [`${u(1)}/${u(2)}/${u(3)}.svg`, `${u(1)}/../${u(3)}.jpg`, `${u(1)}/${u(2)}/${u(3)}.jpg/extra`, `${u(1)}/${u(2)}/x.jpg`, `/${u(1)}/${u(2)}/${u(3)}.jpg`, `${u(1)}/${u(2)}/${u(3)}.jpg\n`, 'a.jpg']) {
    assert.equal(m.parseAssetPath(bad), null, bad);
  }
});

test('Range parsing', () => {
  assert.equal(m.parseRange(null, 100), null);
  assert.deepEqual(m.parseRange('bytes=0-9', 100), { start: 0, end: 9 });
  assert.deepEqual(m.parseRange('bytes=90-', 100), { start: 90, end: 99 });
  assert.deepEqual(m.parseRange('bytes=-10', 100), { start: 90, end: 99 });
  assert.deepEqual(m.parseRange('bytes=50-500', 100), { start: 50, end: 99 });
  assert.equal(m.parseRange('bytes=100-', 100), 'invalid');
  assert.equal(m.parseRange('bytes=9-2', 100), 'invalid');
  assert.equal(m.parseRange('bytes=0-1,5-6', 100), null);
  assert.equal(m.parseRange('items=0-1', 100), null);
});
