// GET /functions/v1/media?t=<token>&a=<assetId>
// Server-side media proxy: publication status is re-checked on EVERY request, so a revoked or expired
// link stops serving its images/audio immediately (no long-lived signed URLs). Supports Range for audio.
import { adminClient, allow, clientKey, json, preflight } from '../_shared/http.ts';
import { isValidTokenFormat, sha256Hex } from '../_shared/token.ts';
import { parseRange, UUID_RE } from '../_shared/media.ts';
import { collectAssetIds, ConfigSchema } from '../_shared/config.ts';
import { BUCKET } from '../_shared/cleanup.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return preflight(req);
  if (req.method !== 'GET' && req.method !== 'HEAD') return json(req, 405, { error: 'method_not_allowed' });
  const url = new URL(req.url);
  const token = url.searchParams.get('t');
  const assetId = url.searchParams.get('a');
  if (!isValidTokenFormat(token) || !assetId || !UUID_RE.test(assetId)) return json(req, 404, { error: 'not_found' });

  const admin = adminClient();
  if (!(await allow(admin, await clientKey(req), 'media', 240, 60))) return json(req, 429, { error: 'rate_limited' });

  const { data } = await admin.rpc('lookup_publication', { p_hash: await sha256Hex(token) });
  const row = Array.isArray(data) ? data[0] : data;
  if (!row || row.state !== 'live') return json(req, row && (row.state === 'expired' || row.state === 'revoked') ? 410 : 404, { error: 'not_found' });

  const snapshot = ConfigSchema.safeParse(row.snapshot);
  if (!snapshot.success || !collectAssetIds(snapshot.data).includes(assetId)) return json(req, 404, { error: 'not_found' });

  const { data: asset } = await admin.from('proposal_assets').select('storage_path, mime_type, size_bytes').eq('id', assetId).eq('proposal_id', row.proposal_id).maybeSingle();
  if (!asset) return json(req, 404, { error: 'not_found' });
  const { data: blob, error } = await admin.storage.from(BUCKET).download(asset.storage_path);
  if (error || !blob) return json(req, 404, { error: 'not_found' });

  const bytes = new Uint8Array(await blob.arrayBuffer());
  const headers: Record<string, string> = {
    'Content-Type': asset.mime_type,
    'Accept-Ranges': 'bytes',
    'X-Content-Type-Options': 'nosniff',
    'X-Robots-Tag': 'noindex, nofollow',
    'Cross-Origin-Resource-Policy': 'cross-origin',
    // Short private cache; revocation latency is therefore at most this long for already-loaded media.
    'Cache-Control': 'private, max-age=60',
    'Referrer-Policy': 'no-referrer',
  };
  const range = parseRange(req.headers.get('range'), bytes.length);
  if (range === 'invalid') return new Response(null, { status: 416, headers: { ...headers, 'Content-Range': `bytes */${bytes.length}` } });
  if (range) {
    const part = bytes.slice(range.start, range.end + 1);
    return new Response(req.method === 'HEAD' ? null : part, {
      status: 206,
      headers: { ...headers, 'Content-Range': `bytes ${range.start}-${range.end}/${bytes.length}`, 'Content-Length': String(part.length) },
    });
  }
  return new Response(req.method === 'HEAD' ? null : bytes, { status: 200, headers: { ...headers, 'Content-Length': String(bytes.length) } });
});
