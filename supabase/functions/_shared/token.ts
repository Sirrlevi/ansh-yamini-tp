/** Share-token helpers. Runtime-neutral (Web Crypto only) so they are unit-tested under Node and run in Deno. */

const B64URL = /^[A-Za-z0-9_-]{43}$/; // 32 random bytes => 43 base64url chars

export function generateToken(bytes = 32): string {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  let bin = '';
  for (const b of buf) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function isValidTokenFormat(token: unknown): token is string {
  return typeof token === 'string' && B64URL.test(token);
}

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function safeEqual(a: string, b: string): boolean {
  const ea = new TextEncoder().encode(a);
  const eb = new TextEncoder().encode(b);
  let diff = ea.length ^ eb.length;
  for (let i = 0; i < Math.max(ea.length, eb.length); i++) diff |= (ea[i] ?? 0) ^ (eb[i] ?? 0);
  return diff === 0;
}

/** Accept a raw token, pretty share URL, or current /p.html?token=... URL. */
export function extractToken(input: string): string | null {
  const trimmed = input.trim();
  if (isValidTokenFormat(trimmed)) return trimmed;

  try {
    const parsed = new URL(trimmed, 'https://share.invalid');
    const queryToken = parsed.searchParams.get('token');
    if (isValidTokenFormat(queryToken)) return queryToken;
  } catch {
    // Continue with the strict pretty-URL parser.
  }

  const fromUrl = /\/p\/([A-Za-z0-9_-]{43})(?:[/?#]|$)/.exec(trimmed)?.[1];
  return isValidTokenFormat(fromUrl) ? fromUrl : null;
}
