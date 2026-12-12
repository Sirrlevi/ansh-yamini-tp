// POST /functions/v1/get-proposal  { token }   (public; no login needed by the recipient)
// The database decides if the link is live (token exists, published, not revoked, now() < expires_at).
import { adminClient, allow, clientKey, json, preflight, readJson } from '../_shared/http.ts';
import { isValidTokenFormat, sha256Hex } from '../_shared/token.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return preflight(req);
  if (req.method !== 'POST') return json(req, 405, { error: 'method_not_allowed' });
  const admin = adminClient();
  if (!(await allow(admin, await clientKey(req), 'view', 120, 60))) return json(req, 429, { error: 'rate_limited' });

  const body = await readJson(req, 1024);
  if (!isValidTokenFormat(body?.token)) return json(req, 404, { error: 'not_found' });

  const { data, error } = await admin.rpc('lookup_publication', { p_hash: await sha256Hex(body!.token as string) });
  const row = Array.isArray(data) ? data[0] : data;
  if (error || !row) return json(req, 500, { error: 'lookup_failed' });

  if (row.state === 'live') {
    // Only the validated snapshot and expiry leave the server: no owner id, e-mail or proposal id.
    return json(req, 200, { config: row.snapshot, expiresAt: row.expires_at });
  }
  if (row.state === 'expired' || row.state === 'revoked') return json(req, 410, { error: 'expired' });
  return json(req, 404, { error: 'not_found' });
});
