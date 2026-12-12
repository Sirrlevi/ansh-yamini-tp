// POST /functions/v1/delete-account  { confirm: "DELETE" }   (owner JWT required)
// Deletes the auth user; foreign keys cascade to profile, proposals and asset rows, and a DB trigger
// queues every uploaded file, which is then removed from storage straight away.
import { adminClient, allow, json, preflight, readJson, requireUser } from '../_shared/http.ts';
import { drainStorageQueue } from '../_shared/cleanup.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return preflight(req);
  if (req.method !== 'POST') return json(req, 405, { error: 'method_not_allowed' });
  const admin = adminClient();
  const user = await requireUser(req, admin);
  if (!user) return json(req, 401, { error: 'unauthorized' });
  if (!(await allow(admin, `user:${user.id}`, 'delete-account', 3, 3600))) return json(req, 429, { error: 'rate_limited' });
  const body = await readJson(req, 512);
  if (body?.confirm !== 'DELETE') return json(req, 400, { error: 'confirmation_required' });

  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return json(req, 500, { error: 'delete_failed' });
  await drainStorageQueue(admin, 500);
  return json(req, 200, { ok: true });
});
