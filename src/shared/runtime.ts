/** Shared bootstrap used by demo.html, p.html (public + preview). */
import type { ImageRef, ProposalConfig } from '../../supabase/functions/_shared/config.ts';
import { renderClassicMarkup } from '../../classic/markup.ts';
import { applyTheme } from '../../classic/theme.ts';
import { initClassicStory } from '../../script.js';

export type Song = { title: string; url: string };

export function builtinUrl(ref: ImageRef): string | null {
  const m = /^builtin:(\w+)$/.exec(ref);
  return m ? `/assets/${m[1]}.jpg` : null;
}

declare global {
  interface Window {
    __PROPOSAL_MASCOT__?: ProposalConfig['mascot'];
  }
}

async function mountMascot(mascot: ProposalConfig['mascot']): Promise<void> {
  if (mascot.variant === 'none') return;
  const mount = document.createElement('div');
  mount.id = 'yamini-mascot-root';
  mount.dataset.placement = mascot.placement;
  mount.dataset.animation = mascot.animation;
  mount.dataset.variant = mascot.variant;
  document.body.appendChild(mount);
  window.__PROPOSAL_MASCOT__ = mascot;
  try {
    await import('../../mascot-react/main.tsx');
  } catch (error) {
    // The static fallback below mounts when the React mascot is unavailable.
    console.warn('React mascot failed to load; using the static mascot.', error);
  }
  await import('../../mascot-fallback.js');
}

export async function renderStory(
  root: HTMLElement,
  cfg: ProposalConfig,
  opts: { resolveImage: (ref: ImageRef) => string; songs: Song[]; mode: 'demo' | 'public' | 'preview' },
): Promise<void> {
  root.innerHTML = renderClassicMarkup(cfg, opts.resolveImage);
  applyTheme(cfg, opts.resolveImage);
  initClassicStory(cfg, { songs: opts.songs, mode: opts.mode });
  await mountMascot(cfg.mascot);
  if (opts.mode === 'public') {
    const footer = document.createElement('div');
    footer.className = 'public-report-footer';
    const link = document.createElement('a');
    link.className = 'public-report-link';
    link.href = '/report?link=' + encodeURIComponent(location.href);
    link.textContent = 'Report this link';
    link.rel = 'nofollow';
    footer.append(link);
    root.append(footer);
  }
}
