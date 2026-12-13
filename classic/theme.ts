/**
 * Applies a validated ProposalConfig theme to the page via CSS variables.
 * Only values that passed the zod schema (hex colours, enumerated fonts) ever reach this code.
 */
import { contrastRatio, mixColors, readableOn, type ImageRef, type ProposalConfig } from '../supabase/functions/_shared/config.ts';

const WEIGHTS = { regular: '400', medium: '500', bold: '600' } as const;
const SCALE = { small: '0.92', medium: '1', large: '1.1' } as const;

function rgba(color: string, alpha: number): string {
  const n = parseInt(color.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

function fontStack(family: string, kind: 'heading' | 'body'): string {
  const fallback = kind === 'heading' ? "Georgia, serif" : 'system-ui, sans-serif';
  return `'${family}', ${fallback}`;
}

/** Fonts the page does not already load via its static <link>. Safe: family names come from an enum. */
export function fontStylesheetHref(cfg: ProposalConfig): string {
  const families = new Set([cfg.theme.headingFont, cfg.theme.bodyFont, 'Caveat']);
  const query = [...families].map((f) => `family=${f.replace(/ /g, '+')}:wght@400;500;600;700`).join('&');
  return `https://fonts.googleapis.com/css2?${query}&display=swap`;
}

export function themeVariables(cfg: ProposalConfig, resolveImage: (ref: ImageRef) => string): Record<string, string> {
  const c = cfg.theme.colors;
  const bg = cfg.background;
  let slideBackground: string;
  const surface = bg.type === 'solid' ? bg.solid : c.background;

  if (bg.type === 'solid') {
    slideBackground = bg.solid;
  } else if (bg.type === 'gradient') {
    slideBackground = `linear-gradient(${bg.gradientAngle}deg, ${bg.gradientFrom}, ${bg.gradientTo})`;
  } else if (bg.type === 'image' && bg.image) {
    const url = resolveImage(bg.image).replace(/["\\\n\r]/g, '');
    // A veil keeps text readable on any photo.
    slideBackground = `linear-gradient(${rgba(c.background, 0.6)}, ${rgba(c.background, 0.6)}), url("${url}") center / cover no-repeat`;
  } else {
    slideBackground = `radial-gradient(ellipse at 50% 43%, ${mixColors(c.cardBackground, c.background, 0.5)} 0%, ${c.background} 60%, ${mixColors(c.highlight, c.background, 0.35)} 100%)`;
  }

  const textOnSurface = contrastRatio(c.text, surface) >= 3 ? c.text : readableOn(surface);
  return {
    '--ink': textOnSurface,
    '--muted': mixColors(textOnSurface, surface, 0.62),
    '--rose': c.primary,
    '--rose-deep': c.secondary,
    '--rose-light': c.highlight,
    '--cream': c.background,
    '--paper': c.cardBackground,
    '--lavender': c.highlight,
    '--gold': c.accent,
    '--line': mixColors(textOnSurface, surface, 0.16),
    '--btn-bg': c.button,
    '--btn-fg': readableOn(c.button),
    '--slide-bg': slideBackground,
    '--font-heading': fontStack(cfg.theme.headingFont, 'heading'),
    '--font-body': fontStack(cfg.theme.bodyFont, 'body'),
    '--body-weight': WEIGHTS[cfg.theme.fontWeight],
    '--text-scale': SCALE[cfg.theme.textSize],
    'color-scheme': contrastRatio('#ffffff', surface) > 4 ? 'dark' : 'light',
  };
}

export function applyTheme(cfg: ProposalConfig, resolveImage: (ref: ImageRef) => string, doc: Document = document): void {
  const root = doc.documentElement;
  for (const [key, value] of Object.entries(themeVariables(cfg, resolveImage))) {
    root.style.setProperty(key, value);
  }
  root.dataset.themePreset = cfg.theme.preset;
  root.dataset.proposalStyle = cfg.visualStyle ?? 'classic';
  if (!doc.getElementById('proposal-fonts')) {
    const link = doc.createElement('link');
    link.id = 'proposal-fonts';
    link.rel = 'stylesheet';
    link.href = fontStylesheetHref(cfg);
    doc.head.appendChild(link);
  }
}
