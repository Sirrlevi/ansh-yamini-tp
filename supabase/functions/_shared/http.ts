/** Small HTTP helpers shared by the Edge Functions. */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

declare const Deno: { env: { get(name: string): string | undefined } };

const env = (name: string): string => {
  const v = Deno.env.get(name);
  if (!v) throw new Error(`Missing environment variable ${name}`);
  return v;
};

/** Service-role client. NEVER expose this key to the browser; it only exists inside Edge Functions. */
export function adminClient(): SupabaseClient {
  return createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export const SITE_URL = (): string => env('SITE_URL').replace(/\/+$/, '');

function allowedOrigins(): string[] {
  const extra = (Deno.env.get('ALLOWED_ORIGINS') ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  return [SITE_URL(), ...extra];
}

export function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') ?? '';
  const allowed = allowedOrigins().includes(origin);
  return {
    ...(allowed ? { 'Access-Control-Allow-Origin': origin } : {}),
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    Vary: 'Origin',
  };
}

const BASE_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
};

export function json(req: Request, status: number, body: unknown, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...BASE_HEADERS, ...corsHeaders(req), ...extra },
  });
}

export function preflight(req: Request): Response {
  return new Response(null, { status: 204, headers: { ...corsHeaders(req), 'Access-Control-Max-Age': '600' } });
}

export async function readJson(req: Request, maxBytes = 64 * 1024): Promise<Record<string, unknown> | null> {
  const declaredLength = Number(req.headers.get('content-length'));
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) return null;

  const reader = req.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    const value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Authenticated user from the `Authorization: Bearer <jwt>` header, verified by Supabase Auth. */
export async function requireUser(req: Request, admin: SupabaseClient): Promise<{ id: string } | null> {
  const jwt = /^Bearer (.+)$/.exec(req.headers.get('authorization') ?? '')?.[1];
  if (!jwt) return null;
  const { data, error } = await admin.auth.getUser(jwt);
  return error || !data.user ? null : { id: data.user.id };
}

/** Stable, non-reversible identifier for rate limiting (never stores raw IPs). */
export async function clientKey(req: Request): Promise<string> {
  const ip = req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  const data = new TextEncoder().encode(`${ip}|${Deno.env.get('RATE_LIMIT_SALT') ?? env('SUPABASE_SERVICE_ROLE_KEY')}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return 'ip:' + [...new Uint8Array(digest)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function allow(admin: SupabaseClient, key: string, action: string, max: number, windowSeconds: number): Promise<boolean> {
  const { data, error } = await admin.rpc('consume_rate_limit', { p_key: key, p_action: action, p_max: max, p_window_seconds: windowSeconds });
  return !error && data === true;
}
