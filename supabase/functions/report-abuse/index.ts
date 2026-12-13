// Public abuse-report intake. Reports are saved first; Telegram notification is best-effort.
import { adminClient, allow, clientKey, json, preflight, readJson, SITE_URL } from '../_shared/http.ts';
import { extractToken, sha256Hex } from '../_shared/token.ts';

declare const Deno: { env: { get(name: string): string | undefined } };

const REASONS = ['illegal', 'harassment', 'non-consensual', 'minor-safety', 'spam', 'other'];
const html = (value: unknown): string => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

async function telegram(token: string, method: string, payload: Record<string, unknown>) {
  const response = await fetch('https://api.telegram.org/bot' + token + '/' + method, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const body = await response.json().catch(() => null);
  if (!response.ok || !body?.ok) throw new Error('Telegram API rejected the notification.');
  return body.result;
}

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
  if (!token) return json(req, 400, { error: 'invalid_link' });

  const details = typeof body?.details === 'string' ? body.details.trim().slice(0, 1000) : '';
  const contact = typeof body?.contact === 'string' ? body.contact.trim().slice(0, 160) : '';
  const reportedUrl = SITE_URL() + '/p.html?token=' + encodeURIComponent(token);
  const { data: proposal, error: lookupError } = await admin
    .from('proposals')
    .select('id, owner_id, title, template_key, status, created_at, published_at, expires_at')
    .eq('share_token_hash', await sha256Hex(token))
    .maybeSingle();
  if (lookupError) return json(req, 500, { error: 'report_lookup_failed' });

  const { data: created, error: insertError } = await admin.from('abuse_reports').insert({
    proposal_id: proposal?.id ?? null,
    reported_user_id: proposal?.owner_id ?? null,
    reported_url: reportedUrl,
    reason,
    details,
    reporter_hash: who,
    reporter_contact: contact || null,
  }).select('id').single();

  if (insertError || !created) {
    console.error('Could not persist abuse report:', insertError?.message ?? 'no row returned');
    return json(req, 500, { error: 'report_save_failed' });
  }

  const reportId = Number(created.id);
  const botToken = Deno.env.get('TELEGRAM_BOT_TOKEN');
  const adminId = Deno.env.get('TELEGRAM_ADMIN_ID');
  if (!botToken || !adminId || !/^\d{5,20}$/.test(adminId)) {
    await admin.from('abuse_reports').update({
      notification_status: 'not_configured',
      notification_error: 'Telegram bot secrets are not configured.',
    }).eq('id', reportId);
    return json(req, 200, { ok: true });
  }

  try {
    let creatorName = '';
    let creatorEmail = '';
    let creatorBlocked = false;
    if (proposal?.owner_id) {
      const { data: profile } = await admin.from('profiles').select('display_name').eq('id', proposal.owner_id).maybeSingle();
      const { data: authData } = await admin.auth.admin.getUserById(proposal.owner_id);
      const { data: block } = await admin.from('user_blocks').select('user_id').eq('user_id', proposal.owner_id).maybeSingle();
      creatorName = profile?.display_name ?? '';
      creatorEmail = authData?.user?.email ?? '';
      creatorBlocked = !!block;
    }

    const lines = [
      '<b>🚨 ABUSE REPORT #' + reportId + '</b>',
      '<b>Status:</b> Pending',
      '',
      '<b>REPORTED URL</b>',
      '<a href="' + html(reportedUrl) + '">Open reported URL</a>',
      '<code>' + html(reportedUrl) + '</code>',
      '',
      '<b>REPORT DETAILS</b>',
      '<b>Reason:</b> ' + html(labels[reason] ?? reason),
      '<b>Submitted:</b> ' + html(new Date().toISOString()),
      '<b>Proposal:</b> ' + html(proposal?.title ?? 'No matching proposal'),
      '<b>Template / status:</b> ' + html(proposal ? proposal.template_key + ' / ' + proposal.status : 'Not matched to a proposal'),
      '<b>Creator:</b> ' + html(creatorName || 'Unknown'),
      '<b>Creator email:</b> ' + html(creatorEmail || 'Unavailable'),
      '<b>Creator ID:</b> ' + html(proposal?.owner_id ?? 'Not matched'),
      '<b>Reporter contact:</b> ' + html(contact || 'Not provided'),
      '<b>Additional details:</b> ' + html(details || 'No extra details'),
    ];

    const keyboard: Record<string, unknown>[][] = [];
    keyboard.push([{ text: '↗ Open reported URL', url: reportedUrl }]);
    keyboard.push([{ text: '📋 Full details', callback_data: 'info:' + reportId }]);
    if (proposal?.id) keyboard.push([
      { text: '⛔ Revoke URL', callback_data: 'confirm:revoke:' + reportId },
      { text: '🗑 Delete proposal', callback_data: 'confirm:delete:' + reportId },
    ]);
    keyboard.push([
      { text: '🟡 Reviewing', callback_data: 'status:reviewing:' + reportId },
      { text: '✅ Resolve', callback_data: 'status:resolved:' + reportId },
    ]);
    keyboard.push([{ text: 'Dismiss', callback_data: 'status:dismissed:' + reportId }]);
    if (proposal?.owner_id) keyboard.push([{
      text: creatorBlocked ? 'Unblock creator' : 'Block creator',
      callback_data: 'confirm:' + (creatorBlocked ? 'unblock' : 'block') + ':' + reportId,
    }]);

    const sent = await telegram(botToken, 'sendMessage', {
      chat_id: adminId,
      text: lines.join('\n'),
      parse_mode: 'HTML',
      disable_web_page_preview: true,
      reply_markup: { inline_keyboard: keyboard },
    });
    await admin.from('abuse_reports').update({
      notification_status: 'sent',
      notification_error: null,
      telegram_message_id: sent?.message_id ?? null,
    }).eq('id', reportId);
  } catch (error) {
    const message = String((error as Error)?.message ?? error).slice(0, 200);
    console.error('Telegram abuse notification failed:', message);
    await admin.from('abuse_reports').update({
      notification_status: 'failed',
      notification_error: message,
    }).eq('id', reportId);
  }

  return json(req, 200, { ok: true });
});
