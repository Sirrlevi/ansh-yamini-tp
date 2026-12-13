// POST /functions/v1/publish  { proposalId, durationHours? }  (owner JWT required)
// Validates the draft, writes an immutable snapshot, mints a high-entropy token (only its hash is stored)
// and sets expires_at from the DATABASE clock. Re-publishing rotates the token and resets the timer.
import { adminClient, allow, json, preflight, readJson, requireUser, SITE_URL } from '../_shared/http.ts';
import { generateToken, sha256Hex } from '../_shared/token.ts';
import { UUID_RE } from '../_shared/media.ts';
import { buildSnapshot, collectAssetIds, DEFAULT_DURATION_HOURS, DURATION_OPTIONS_HOURS } from '../_shared/config.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return preflight(req);
  if (req.method !== 'POST') return json(req, 405, { error: 'method_not_allowed' });
  const admin = adminClient();
  const user = await requireUser(req, admin);
  if (!user) return json(req, 401, { error: 'unauthorized' });
  const { data: block } = await admin.from('user_blocks').select('user_id').eq('user_id', user.id).maybeSingle();
  if (block) return json(req, 403, { error: 'user_blocked' });
  if (!(await allow(admin, `user:${user.id}`, 'publish', 10, 3600))) return json(req, 429, { error: 'rate_limited' });

  const body = await readJson(req);
  const proposalId = body?.proposalId;
  const hours = body?.durationHours ?? DEFAULT_DURATION_HOURS;
  if (typeof proposalId !== 'string' || !UUID_RE.test(proposalId)) return json(req, 400, { error: 'invalid_proposal' });
  if (typeof hours !== 'number' || !(DURATION_OPTIONS_HOURS as readonly number[]).includes(hours)) return json(req, 400, { error: 'invalid_duration' });

  const { data: proposal } = await admin.from('proposals').select('id, draft_config').eq('id', proposalId).eq('owner_id', user.id).maybeSingle();
  if (!proposal) return json(req, 404, { error: 'not_found' });

  let snapshot;
  try {
    snapshot = buildSnapshot(proposal.draft_config);
  } catch (e) {
    const issues = (e as { issues?: { path: (string | number)[]; message: string }[] }).issues ?? [];
    return json(req, 422, { error: 'invalid_config', issues: issues.slice(0, 10).map((i) => `${i.path.join('.')}: ${i.message}`) });
  }

  // Every referenced upload must belong to THIS proposal, with the right type for where it is used.
  const ids = collectAssetIds(snapshot);
  if (ids.length) {
    const { data: assets } = await admin.from('proposal_assets').select('id, asset_type').eq('proposal_id', proposal.id).in('id', ids);
    const found = new Map((assets ?? []).map((a) => [a.id as string, a.asset_type as string]));
    const musicId = snapshot.music.asset?.slice('asset:'.length);
    const bad = ids.filter((id) => !found.has(id) || (id === musicId ? found.get(id) !== 'audio' : found.get(id) !== 'image'));
    if (bad.length) return json(req, 422, { error: 'invalid_assets', issues: ['Some uploaded files are missing or used in the wrong place. Re-add them in the editor.'] });
  }

  const token = generateToken();
  const { data: expiresAt, error } = await admin.rpc('publish_proposal', {
    p_owner: user.id,
    p_proposal: proposal.id,
    p_hash: await sha256Hex(token),
    p_hours: hours,
    p_snapshot: snapshot,
  });
  if (error) return json(req, 500, { error: 'publish_failed' });
  // Use the explicit HTML entry instead of a pretty /p/:token rewrite. This works on both
  // Cloudflare Pages and Workers Static Assets, where _redirects handling can differ.
  return json(req, 200, { url: `${SITE_URL()}/p.html?token=${encodeURIComponent(token)}`, expiresAt, durationHours: hours });
});
