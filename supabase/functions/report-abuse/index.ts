// POST /functions/v1/report-abuse  { link, reason, details? }   (public)
// Always answers "ok" so the form cannot be used to probe which links exist.
import { adminClient, allow, clientKey, json, preflight, readJson } from '../_shared/http.ts';
import { extractToken, sha256Hex } from '../_shared/token.ts';

const REASONS = ['illegal', 'harassment', 'non-consensual', 'minor-safety', 'spam', 'other'];

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return preflight(req);
  if (req.method !== 'POST') return json(req, 405, { error: 'method_not_allowed' });
  const admin = adminClient();
  const who = await clientKey(req);
  if (!(await allow(admin, who, 'report', 5, 3600))) return json(req, 429, { error: 'rate_limited' });

  const body = await readJson(req, 4096);
  const reason = body?.reason;
  if (typeof reason !== 'string' || !REASONS.includes(reason)) return json(req, 400, { error: 'invalid_reason' });
  const token = typeof body?.link === 'string' ? extractToken(body.link) : null;
  const details = typeof body?.details === 'string' ? body.details.slice(0, 1000) : '';

  let proposalId: string | null = null;
  if (token) {
    const { data } = await admin.from('proposals').select('id').eq('share_token_hash', await sha256Hex(token)).maybeSingle();
    proposalId = (data?.id as string | undefined) ?? null;
  }
  await admin.from('abuse_reports').insert({ proposal_id: proposalId, reason, details, reporter_hash: who });
  return json(req, 200, { ok: true });
});
