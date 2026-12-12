import { defaultConfig, THEME_COLORS, type ProposalConfig } from '../../supabase/functions/_shared/config.ts';

export type TemplatePresetId = 'classic' | 'love-letter' | 'cinematic' | 'playful' | 'minimal' | 'long-distance';

export interface TemplatePreset {
  id: TemplatePresetId;
  name: string;
  mood: string;
  description: string;
  image: string;
  accent: string;
}

export const TEMPLATE_PRESETS: TemplatePreset[] = [
  { id: 'classic', name: 'Classic story', mood: 'the full interactive experience', description: 'A complete story with a letter, mini games, gallery, notes and a gentle final question.', image: '/assets/hearts.jpg', accent: '#c5768d' },
  { id: 'love-letter', name: 'A little love letter', mood: 'soft and personal', description: 'A quieter, letter-first experience for saying what you mean without too much noise.', image: '/assets/bows.jpg', accent: '#b76e79' },
  { id: 'cinematic', name: 'Midnight cinema', mood: 'dramatic and intimate', description: 'Deep colours, warm highlights and a slower, cinematic atmosphere.', image: '/assets/maroon.jpg', accent: '#e08aa5' },
  { id: 'playful', name: 'Sweet & playful', mood: 'bright and fun', description: 'Pastel colours, little surprises and a playful flow with the mascot.', image: '/assets/split.jpg', accent: '#c2587f' },
  { id: 'minimal', name: 'Less, but better', mood: 'clean and understated', description: 'A clean, distraction-free layout that keeps the words and photos in focus.', image: '/assets/hearts.jpg', accent: '#444444' },
  { id: 'long-distance', name: 'Miles apart', mood: 'warm and thoughtful', description: 'A softer lavender palette for a message that travels a little farther.', image: '/assets/bats.jpg', accent: '#8e78b8' },
];

export function createTemplateConfig(id: TemplatePresetId): ProposalConfig {
  const cfg = defaultConfig();
  const setTheme = (preset: keyof typeof THEME_COLORS) => {
    cfg.theme.preset = preset;
    cfg.theme.colors = { ...THEME_COLORS[preset] };
  };

  switch (id) {
    case 'love-letter':
      setTheme('rose-gold');
      cfg.layout.order = ['letter', 'confession', 'compliments', 'gallery', 'notes', 'meter', 'game', 'scratch'];
      cfg.layout.hidden = ['game', 'scratch', 'meter'];
      cfg.mascot.variant = 'sweetheart';
      cfg.mascot.animation = 'calm';
      cfg.content.intro.title = 'A letter for you.';
      cfg.content.intro.copy = 'A few things I wanted to say, in my own words.';
      cfg.content.hero.heading = 'I wrote this';
      cfg.content.hero.emphasis = 'for you.';
      cfg.content.letter.heading = 'A letter,';
      cfg.content.letter.emphasis = 'from me to you.';
      break;
    case 'cinematic':
      setTheme('dark-love');
      cfg.layout.transition = 'fade';
      cfg.layout.order = ['confession', 'letter', 'gallery', 'compliments', 'notes', 'meter', 'scratch', 'game'];
      cfg.layout.hidden = ['game', 'scratch'];
      cfg.background.type = 'gradient';
      cfg.background.gradientFrom = '#14090e';
      cfg.background.gradientTo = '#382033';
      cfg.background.gradientAngle = 145;
      cfg.mascot.variant = 'heart';
      cfg.mascot.animation = 'calm';
      cfg.effects.hearts = true;
      cfg.content.intro.title = 'Something worth saying.';
      cfg.content.intro.copy = 'Take a breath. This little moment is for you.';
      cfg.content.hero.eyebrow = 'AFTER ALL THIS TIME';
      cfg.content.hero.heading = 'Some feelings';
      cfg.content.hero.emphasis = 'stay with you.';
      break;
    case 'playful':
      setTheme('pastel-hearts');
      cfg.layout.transition = 'scale';
      cfg.layout.order = ['game', 'compliments', 'gallery', 'scratch', 'letter', 'confession', 'notes', 'meter'];
      cfg.mascot.variant = 'pink';
      cfg.mascot.animation = 'lively';
      cfg.effects.hearts = true;
      cfg.effects.floating = true;
      cfg.effects.confetti = true;
      cfg.content.intro.title = 'psst… this is for you!';
      cfg.content.intro.copy = 'A tiny surprise, with a few silly little moments.';
      cfg.content.hero.heading = 'You make';
      cfg.content.hero.emphasis = 'ordinary days cute.';
      break;
    case 'minimal':
      setTheme('minimal-white');
      cfg.layout.transition = 'soft';
      cfg.layout.order = ['confession', 'letter', 'gallery', 'compliments', 'notes', 'meter', 'game', 'scratch'];
      cfg.layout.hidden = ['game', 'scratch', 'gallery', 'meter'];
      cfg.mascot.variant = 'minimal';
      cfg.mascot.animation = 'still';
      cfg.effects.hearts = false;
      cfg.effects.floating = false;
      cfg.effects.confetti = false;
      cfg.content.intro.title = 'Just one question.';
      cfg.content.intro.copy = 'No grand gestures. Just something honest.';
      cfg.content.hero.heading = 'I wanted to';
      cfg.content.hero.emphasis = 'tell you this.';
      break;
    case 'long-distance':
      setTheme('lavender-dream');
      cfg.layout.transition = 'fade';
      cfg.layout.order = ['confession', 'gallery', 'letter', 'notes', 'compliments', 'meter', 'game', 'scratch'];
      cfg.layout.hidden = ['game', 'scratch'];
      cfg.mascot.variant = 'sleepyhead';
      cfg.mascot.animation = 'calm';
      cfg.background.type = 'gradient';
      cfg.background.gradientFrom = '#f6f2fb';
      cfg.background.gradientTo = '#e6ddf3';
      cfg.content.intro.title = 'A little closer, somehow.';
      cfg.content.intro.copy = 'For the miles between us, and the things that still feel close.';
      cfg.content.hero.heading = 'Even from';
      cfg.content.hero.emphasis = 'miles away.';
      cfg.content.gallery.caption = 'little things that make the distance feel smaller';
      break;
    case 'classic':
    default:
      cfg.mascot.variant = 'classic';
      break;
  }
  return cfg;
}
