// POST /functions/v1/register-asset  { proposalId, path, consentAudio? }   (owner JWT required)
// The browser uploads straight to the private bucket; this function then VERIFIES the stored object
// (real file type from magic bytes, size, quotas, ownership) before it becomes a usable asset.
// Invalid uploads are deleted immediately.
import { adminClient, allow, json, preflight, readJson, requireUser } from '../_shared/http.ts';
import { EXT_TO_MIME, parseAssetPath, sniffMime, UUID_RE } from '../_shared/media.ts';
import { LIMITS } from '../_shared/config.ts';
import { BUCKET } from '../_shared/cleanup.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return preflight(req);
  if (req.method !== 'POST') return json(req, 405, { error: 'method_not_allowed' });
  const admin = adminClient();
  const user = await requireUser(req, admin);
  if (!user) return json(req, 401, { error: 'unauthorized' });
  const { data: block } = await admin.from('user_blocks').select('user_id').eq('user_id', user.id).maybeSingle();
  if (block) return json(req, 403, { error: 'user_blocked' });
  if (!(await allow(admin, `user:${user.id}`, 'upload', 60, 3600))) return json(req, 429, { error: 'rate_limited' });

  const body = await readJson(req, 4096);
  const path = body?.path;
  const proposalId = body?.proposalId;
  if (typeof path !== 'string' || typeof proposalId !== 'string' || !UUID_RE.test(proposalId)) return json(req, 400, { error: 'invalid_request' });
  const parsed = parseAssetPath(path);
  // The path must live in THIS user's folder, under the stated proposal. Anything else is rejected, never trusted.
  if (!parsed || parsed.ownerId !== user.id || parsed.proposalId !== proposalId) return json(req, 403, { error: 'forbidden_path' });

  const reject = async (status: number, error: string, message: string) => {
    await admin.storage.from(BUCKET).remove([path]);
    return json(req, status, { error, message });
  };

  const { data: proposal } = await admin.from('proposals').select('id').eq('id', proposalId).eq('owner_id', user.id).maybeSingle();
  if (!proposal) return reject(404, 'not_found', 'Proposal not found.');

  const { data: blob, error: downloadError } = await admin.storage.from(BUCKET).download(path);
  if (downloadError || !blob) return json(req, 404, { error: 'upload_missing', message: 'The upload was not found. Please try again.' });
  const bytes = new Uint8Array(await blob.arrayBuffer());

  const expected = EXT_TO_MIME[parsed.ext];
  const actual = sniffMime(bytes);
  if (!actual || actual !== expected.mime) return reject(415, 'unsupported_type', 'That file is not a supported JPEG, PNG, WebP, MP3, OGG or M4A file.');

  const limit = expected.kind === 'image' ? LIMITS.maxImageBytes : LIMITS.maxAudioBytes;
  if (bytes.length > limit) return reject(413, 'too_large', `Files of this type can be at most ${Math.round(limit / 1048576)} MB.`);
  if (expected.kind === 'audio' && body?.consentAudio !== true) return reject(400, 'consent_required', 'Please confirm you have permission to use this audio.');

  const { data: usage } = await admin.rpc('proposal_usage', { p_proposal: proposalId });
  const u = Array.isArray(usage) ? usage[0] : usage;
  if ((u?.asset_count ?? 0) >= LIMITS.maxAssetsPerProposal) return reject(409, 'too_many_files', 'This proposal has reached its file limit.');
  if ((u?.total_bytes ?? 0) + bytes.length > LIMITS.maxBytesPerProposal) return reject(409, 'quota_exceeded', 'This proposal has reached its storage limit.');

  const { error } = await admin.from('proposal_assets').insert({
    id: parsed.assetId,
    proposal_id: proposalId,
    owner_id: user.id,
    storage_path: path,
    asset_type: expected.kind,
    mime_type: expected.mime,
    size_bytes: bytes.length,
  });
  if (error) return reject(409, 'register_failed', 'Could not save this file. Please try again.');
  return json(req, 200, { id: parsed.assetId, kind: expected.kind, mime: expected.mime, size: bytes.length });
});
