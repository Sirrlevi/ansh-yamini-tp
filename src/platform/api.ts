/**
 * Data layer. Direct table access is limited by RLS + column grants (see the migration);
 * everything that needs trust (publish, revoke, asset registration, account deletion) goes through Edge Functions.
 * Only the public anon key is used in the browser.
 */
import {
  BUCKET as _BUCKET,
  FUNCTIONS_URL,
  supabase,
} from './supabase.ts';
import {
  ConfigSchema,
  LIMITS,
  collectAssetIds,
  defaultConfig,
  pruneMissingAssets,
  TEMPLATE_KEY,
  type ProposalConfig,
} from '../../supabase/functions/_shared/config.ts';

export const BUCKET = _BUCKET;

export type ProposalStatus = 'draft' | 'published' | 'expired' | 'revoked';
export interface ProposalRow {
  id: string;
  title: string;
  template_key: string;
  status: ProposalStatus;
  published_at: string | null;
  expires_at: string | null;
  revoked_at: string | null;

  created_at: string;
  updated_at: string;
  draft_config: unknown;
}
export interface AssetRow { id: string; proposal_id: string; asset_type: 'image' | 'audio'; mime_type: string; size_bytes: number; created_at: string }
export interface TemplateRow { template_key: string; name: string; description: string; preview_image: string | null }

// NEVER select('*'): column grants deliberately hide share_token_hash and published_snapshot.
const PROPOSAL_COLUMNS = 'id,title,template_key,status,published_at,expires_at,revoked_at,created_at,updated_at,draft_config';
const ASSET_COLUMNS = 'id,proposal_id,asset_type,mime_type,size_bytes,created_at';

export class ApiError extends Error {
  constructor(message: string, public code = 'error', public status = 0, public issues: string[] = []) {
    super(message);
  }
}

const FRIENDLY: Record<string, string> = {
  rate_limited: 'Too many requests. Please wait a little and try again.',
  unauthorized: 'Your session expired. Please sign in again.',
  invalid_config: 'Some content is not valid yet. Please check the highlighted fields.',
  invalid_assets: 'Some uploaded files are missing. Please re-add them.',
  publish_failed: 'Could not publish right now. Please try again.',
  not_found: 'This proposal could not be found.',
  consent_required: 'Please confirm you have permission to use this audio.',
  user_blocked: 'This account is restricted from creating or publishing links. Contact the site owner if you think this is a mistake.',
};

async function callFunction<T>(name: string, body: unknown): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new ApiError(FRIENDLY.unauthorized, 'unauthorized', 401);
  let res: Response;
  try {
    res = await fetch(`${FUNCTIONS_URL}/${name}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Network problem. Check your connection and try again.', 'network');
  }
  const json = (await res.json().catch(() => ({}))) as { error?: string; message?: string; issues?: string[] } & Record<string, unknown>;
  if (!res.ok) {
    const code = typeof json.error === 'string' ? json.error : 'error';
    throw new ApiError(json.message ?? FRIENDLY[code] ?? 'Something went wrong. Please try again.', code, res.status, json.issues ?? []);
  }
  return json as T;
}

const fail = (error: { message: string } | null, fallback: string) => {
  if (error) throw new ApiError(fallback, 'db');
};

/* ---------------------------- templates ---------------------------- */
export async function listTemplates(): Promise<TemplateRow[]> {
  const { data, error } = await supabase.from('templates').select('template_key,name,description,preview_image').eq('is_active', true);
  fail(error, 'Could not load templates.');
  return (data ?? []) as TemplateRow[];
}

/* ---------------------------- proposals ---------------------------- */
/** Effective status: a published link whose time has passed is shown as expired even before cleanup runs. */
export function effectiveStatus(p: Pick<ProposalRow, 'status' | 'expires_at'>): ProposalStatus {
  if (p.status === 'published' && p.expires_at && new Date(p.expires_at).getTime() <= Date.now()) return 'expired';
  return p.status;
}

export async function listProposals(): Promise<ProposalRow[]> {
  const { data, error } = await supabase.from('proposals').select(PROPOSAL_COLUMNS).order('updated_at', { ascending: false });
  fail(error, 'Could not load your proposals.');
  return (data ?? []) as ProposalRow[];
}

export async function getProposal(id: string): Promise<ProposalRow | null> {
  const { data, error } = await supabase.from('proposals').select(PROPOSAL_COLUMNS).eq('id', id).maybeSingle();
  fail(error, 'Could not load this proposal.');
  return (data as ProposalRow | null) ?? null;
}

export async function createProposal(title: string, config: ProposalConfig = defaultConfig()): Promise<ProposalRow> {
  const { data, error } = await supabase
    .from('proposals')
    .insert({ title: title.trim().slice(0, 80) || 'Untitled proposal', template_key: TEMPLATE_KEY, draft_config: config })
    .select(PROPOSAL_COLUMNS)
    .single();
  if (error) {
    throw new ApiError(/limit|too many|exceed/i.test(error.message) ? 'You have reached the limit of proposals. Delete one to create another.' : 'Could not create the proposal.', 'db');
  }
  return data as ProposalRow;
}

export async function saveDraft(id: string, title: string, config: ProposalConfig): Promise<string> {
  const { data, error } = await supabase
    .from('proposals')
    .update({ title: title.trim().slice(0, 80) || 'Untitled proposal', draft_config: config })
    .eq('id', id)
    .select('updated_at')
    .single();
  fail(error, 'Could not save. Your changes are kept on screen; try again.');
  return (data as { updated_at: string }).updated_at;
}

export async function deleteProposal(id: string): Promise<void> {
  const { error } = await supabase.from('proposals').delete().eq('id', id);
  fail(error, 'Could not delete the proposal.');
}

/** Duplicates the draft only. Assets are not shared between proposals, so media references are cleared. */
export async function duplicateProposal(source: ProposalRow): Promise<ProposalRow> {
  const parsed = ConfigSchema.safeParse(source.draft_config);
  const base = parsed.success ? pruneMissingAssets(parsed.data, new Set()) : defaultConfig();
  return createProposal(`${source.title} (copy)`.slice(0, 80), base);
}

/* ---------------------------- publishing ---------------------------- */
export async function publishProposal(proposalId: string, hours: number): Promise<{ url: string; expiresAt: string; durationHours: number }> {
  return callFunction('publish', { proposalId, durationHours: hours });
}
export async function revokeProposal(proposalId: string): Promise<void> {
  await callFunction('revoke', { proposalId });
}
export async function deleteAccount(): Promise<void> {
  await callFunction('delete-account', { confirm: 'DELETE' });
  await supabase.auth.signOut();
}
export async function reportAbuse(input: { reason: string; link: string; details: string; contact?: string }): Promise<void> {
  const res = await fetch(`${FUNCTIONS_URL}/report-abuse`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) });
  if (res.status === 429) throw new ApiError(FRIENDLY.rate_limited, 'rate_limited', 429);
  if (!res.ok) throw new ApiError('Could not send the report. Please try again.', 'error', res.status);
}

/* ---------------------------- assets ---------------------------- */
export async function listAssets(proposalId: string): Promise<AssetRow[]> {
  const { data, error } = await supabase.from('proposal_assets').select(ASSET_COLUMNS).eq('proposal_id', proposalId).order('created_at');
  fail(error, 'Could not load uploads.');
  return (data ?? []) as AssetRow[];
}

export async function deleteAsset(id: string): Promise<void> {
  const { error } = await supabase.from('proposal_assets').delete().eq('id', id);
  fail(error, 'Could not remove the file.');
}

/** Short-lived signed URLs, only used inside the owner's editor preview. */
export async function signedAssetUrls(userId: string, proposalId: string, assets: AssetRow[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  await Promise.all(
    assets.map(async (a) => {
      const ext = EXT_BY_MIME[a.mime_type];
      if (!ext) return;
      const { data } = await supabase.storage.from(BUCKET).createSignedUrl(`${userId}/${proposalId}/${a.id}.${ext}`, 3600);
      if (data?.signedUrl) out[a.id] = data.signedUrl;
    }),
  );
  return out;
}

const EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp',
  'audio/mpeg': 'mp3', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a',
};

/** Resize/compress in the browser so a phone photo becomes a small WebP/JPEG before upload. */
export async function compressImage(file: File, maxSide = 1600): Promise<Blob> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new ApiError('Please choose a JPEG, PNG or WebP image.', 'unsupported_type');
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw new ApiError('That image could not be read.', 'bad_image');
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  let blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/webp', 0.82));
  if (!blob || blob.type !== 'image/webp') blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.85));
  if (!blob) throw new ApiError('Could not process that image.', 'bad_image');
  if (blob.size > LIMITS.maxImageBytes) throw new ApiError('That image is still too large after compression.', 'too_large');
  return blob;
}

/**
 * Upload flow: browser -> private bucket (own folder only, enforced by storage RLS) -> register-asset
 * Edge Function, which re-validates the real file type, size and quotas server-side before the asset exists.
 */
export async function uploadAsset(userId: string, proposalId: string, file: File, opts: { audioConsent?: boolean } = {}): Promise<AssetRow> {
  const isAudio = file.type.startsWith('audio/');
  let blob: Blob = file;
  let ext: string;
  if (isAudio) {
    ext = ({ 'audio/mpeg': 'mp3', 'audio/mp3': 'mp3', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a' } as Record<string, string>)[file.type];
    if (!ext) throw new ApiError('Please choose an MP3, OGG or M4A file.', 'unsupported_type');
    if (file.size > LIMITS.maxAudioBytes) throw new ApiError(`Audio can be at most ${LIMITS.maxAudioBytes / 1048576} MB.`, 'too_large');
    if (!opts.audioConsent) throw new ApiError(FRIENDLY.consent_required, 'consent_required');
  } else {
    blob = await compressImage(file);
    ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
  }
  const assetId = crypto.randomUUID();
  const path = `${userId}/${proposalId}/${assetId}.${ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: blob.type || undefined, upsert: false });
  if (error) throw new ApiError('Upload failed. Please try again.', 'upload');
  await callFunction('register-asset', { proposalId, path, consentAudio: isAudio ? true : undefined });
  const { data, error: readError } = await supabase.from('proposal_assets').select(ASSET_COLUMNS).eq('id', assetId).single();
  fail(readError, 'Upload finished but could not be loaded.');
  return data as AssetRow;
}

export { collectAssetIds };
