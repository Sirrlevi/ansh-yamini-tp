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
  if (opts.mode === 'public') {
    // The story locks body scrolling and uses horizontal slides, so the maker credit
    // must be a real final slide, inserted before navigation calculates page counts.
    const creditSlide = document.createElement('section');
    creditSlide.className = 'slide slide-maker-credit';
    creditSlide.setAttribute('aria-labelledby', 'makerCreditTitle');
    const footer = document.createElement('footer');
    footer.className = 'public-report-footer';
    const creditTitle = document.createElement('p');
    creditTitle.className = 'public-maker-kicker';
    creditTitle.id = 'makerCreditTitle';
    creditTitle.textContent = 'A LITTLE THING, MADE WITH CARE';
    const credit = document.createElement('p');
    credit.className = 'public-maker-credit';
    credit.append(document.createTextNode('Made with care using '));
    const maker = document.createElement('a');
    maker.href = location.origin + '/';
    maker.textContent = 'Little Proposal Studio';
    maker.rel = 'home';
    credit.append(maker);
    const invitation = document.createElement('a');
    invitation.className = 'public-maker-cta';
    invitation.href = location.origin + '/signup';
    invitation.textContent = 'Create your own proposal';
    const report = document.createElement('a');
    report.className = 'public-report-link';
    report.href = location.origin + '/report?link=' + encodeURIComponent(location.href);
    report.textContent = 'Report this link';
    report.rel = 'nofollow';
    footer.append(creditTitle, credit, invitation, report);
    creditSlide.append(footer);
    const slides = root.querySelector<HTMLElement>('#slides');
    if (slides) slides.append(creditSlide);
    else root.append(creditSlide);
  }
  applyTheme(cfg, opts.resolveImage);
  initClassicStory(cfg, { songs: opts.songs, mode: opts.mode });
  await mountMascot(cfg.mascot);
}
