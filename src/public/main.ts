/**
 * Public + preview renderer (p.html).
 *
 *  - /p.html?token=…  public link (works with Workers Static Assets without rewrite rules).
 *  - /p/<token>        legacy pretty URL, where the host supports _redirects.
 *  - /p.html?embed=1   editor preview iframe: receives the draft config by postMessage from the same origin.
 *
 * Nothing here trusts the browser clock for expiry: an expired / revoked link gets 410 from the server.
 */
import '../../style.css';
import '../../mascot-fallback.css';
import '../../classic/theme.css';
import './viewer.css';
import { ConfigSchema, type ImageRef, type ProposalConfig } from '../../supabase/functions/_shared/config.ts';
import { builtinUrl, renderStory, type Song } from '../shared/runtime.ts';

const FUNCTIONS_URL = `${import.meta.env.VITE_SUPABASE_URL ?? ''}/functions/v1`;
const ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? '';
const root = document.getElementById('app') as HTMLElement;
const statusEl = document.getElementById('status') as HTMLElement;

function setStatus(message: string, retry = false): void {
  statusEl.hidden = false;
  statusEl.textContent = message;
  if (retry) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Try again';
    button.addEventListener('click', () => location.reload());
    statusEl.append(' ', button);
  }
}

type Manifest = { tracks: { id: string; title: string; file: string }[] };

async function songsFor(cfg: ProposalConfig, resolveAsset: (id: string) => string): Promise<Song[]> {
  const music = cfg.music;
  const title = music.title || 'Our song';
  if (music.source === 'upload' && music.asset) {
    return [{ title, url: resolveAsset(music.asset.slice('asset:'.length)) }];
  }
  if (music.source === 'library' && music.libraryId) {
    try {
      const manifest = (await (await fetch('/music/manifest.json')).json()) as Manifest;
      const track = manifest.tracks.find((t) => t.id === music.libraryId);
      if (track && /^[\w.-]+$/.test(track.file)) return [{ title: track.title, url: `/music/${track.file}` }];
    } catch {
      /* no library music available: the note simply has no soundtrack */
    }
  }
  return [];
}

async function show(cfg: ProposalConfig, resolveAsset: (id: string) => string, mode: 'public' | 'preview') {
  const resolveImage = (ref: ImageRef): string => builtinUrl(ref) ?? resolveAsset(ref.slice('asset:'.length));
  const songs = await songsFor(cfg, resolveAsset);
  statusEl.hidden = true;
  await renderStory(root, cfg, { resolveImage, songs, mode });
}

async function loadPublic(): Promise<void> {
  const token = /^\/p\/([A-Za-z0-9_-]{20,64})\/?$/.exec(location.pathname)?.[1]
    ?? new URLSearchParams(location.search).get('token')?.match(/^[A-Za-z0-9_-]{20,64}$/)?.[0];
  if (!token) {
    location.replace('/404');
    return;
  }
  let response: Response;
  try {
    response = await fetch(`${FUNCTIONS_URL}/get-proposal`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', apikey: ANON_KEY },
      body: JSON.stringify({ token }),
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
    });
  } catch {
    setStatus('We could not reach the server.', true);
    return;
  }
  if (response.status === 410) return void location.replace('/expired');
  if (response.status === 404) return void location.replace('/404');
  if (response.status === 429) return setStatus('Too many requests. Please wait a moment.', true);
  if (!response.ok) return setStatus('Something went wrong opening this note.', true);

  const body = (await response.json()) as { config: unknown };
  const parsed = ConfigSchema.safeParse(body.config);
  if (!parsed.success) return setStatus('This note could not be displayed.');
  const mediaUrl = (id: string) => `${FUNCTIONS_URL}/media?t=${encodeURIComponent(token)}&a=${encodeURIComponent(id)}`;
  await show(parsed.data, mediaUrl, 'public');
}

function loadEmbedded(): void {
  setStatus('Loading preview…');
  let started = false;
  window.addEventListener('message', (event: MessageEvent) => {
    // Only our own origin (the editor) may feed the preview.
    if (event.origin !== location.origin || started) return;
    const data = event.data as { type?: string; config?: unknown; assetUrls?: Record<string, string> } | null;
    if (data?.type !== 'config') return;
    const parsed = ConfigSchema.safeParse(data.config);
    if (!parsed.success) {
      setStatus('This draft has a problem: ' + (parsed.error.issues[0]?.message ?? 'invalid settings'));
      return;
    }
    started = true;
    const urls = data.assetUrls ?? {};
    void show(parsed.data, (id) => (typeof urls[id] === 'string' && /^(https:|blob:)/.test(urls[id]) ? urls[id] : ''), 'preview');
  });
  window.parent.postMessage({ type: 'ready' }, location.origin);
}

if (new URLSearchParams(location.search).get('embed') === '1') loadEmbedded();
else void loadPublic();
