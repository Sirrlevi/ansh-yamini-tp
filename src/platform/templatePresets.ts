import {
  defaultConfig,
  THEME_COLORS,
  type ProposalConfig,
  type ProposalVisualStyle,
} from '../../supabase/functions/_shared/config.ts';

export type TemplatePresetId =
  | 'classic' | 'love-letter' | 'cinematic' | 'playful'
  | 'minimal' | 'long-distance' | 'garden' | 'scrapbook';

export interface TemplatePreset {
  id: TemplatePresetId;
  name: string;
  mood: string;
  description: string;
  image: string;
  accent: string;
  visualStyle: ProposalVisualStyle;
}

export const TEMPLATE_PRESETS: TemplatePreset[] = [
  { id: 'classic', name: 'Classic story', mood: 'the full interactive experience', description: 'A complete little story with a letter, surprises, photos, notes and a gentle final question.', image: '/assets/hearts.jpg', accent: '#c5768d', visualStyle: 'classic' },
  { id: 'love-letter', name: 'A little love letter', mood: 'soft and personal', description: 'An editorial, letter-first experience for saying what you mean without too much noise.', image: '/assets/bows.jpg', accent: '#b76e79', visualStyle: 'editorial' },
  { id: 'cinematic', name: 'Midnight cinema', mood: 'dramatic and intimate', description: 'Deep ink tones, warm highlights and a slow, cinematic atmosphere.', image: '/assets/maroon.jpg', accent: '#e08aa5', visualStyle: 'cinematic' },
  { id: 'playful', name: 'Sweet & playful', mood: 'bright and full of surprises', description: 'Bouncy cards, cheerful colours and a playful flow with the mascot.', image: '/assets/split.jpg', accent: '#c2587f', visualStyle: 'playful' },
  { id: 'minimal', name: 'Less, but better', mood: 'quiet and understated', description: 'A distraction-free composition that lets the words and photographs do the talking.', image: '/assets/hearts.jpg', accent: '#444444', visualStyle: 'minimal' },
  { id: 'long-distance', name: 'Miles apart', mood: 'warm and thoughtful', description: 'Dreamy lavender gradients and soft details for a message that travels farther.', image: '/assets/bats.jpg', accent: '#8e78b8', visualStyle: 'dreamy' },
  { id: 'garden', name: 'Meet me in the garden', mood: 'natural and intimate', description: 'Botanical greens, warm paper and organic shapes for a note that feels like a slow Sunday.', image: '/assets/bows.jpg', accent: '#64866f', visualStyle: 'botanical' },
  { id: 'scrapbook', name: 'Our little scrapbook', mood: 'nostalgic and personal', description: 'Polaroid frames, taped notes and a memory-book layout for your favourite little moments.', image: '/assets/split.jpg', accent: '#c48a62', visualStyle: 'scrapbook' },
];

export function createTemplateConfig(id: TemplatePresetId): ProposalConfig {
  const cfg = defaultConfig();
  cfg.visualStyle = TEMPLATE_PRESETS.find((item) => item.id === id)?.visualStyle ?? 'classic';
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
    case 'garden':
      cfg.theme.preset = 'custom';
      cfg.theme.colors = {
        primary: '#6f9278', secondary: '#456d54', background: '#f4f7ef',
        text: '#2f3b31', accent: '#c8a96a', button: '#456d54',
        cardBackground: '#fffef8', highlight: '#e1eadc',
      };
      cfg.layout.transition = 'soft';
      cfg.layout.order = ['gallery', 'confession', 'letter', 'compliments', 'notes', 'meter', 'game', 'scratch'];
      cfg.layout.hidden = ['game', 'scratch'];
      cfg.background.type = 'gradient';
      cfg.background.gradientFrom = '#f4f7ef';
      cfg.background.gradientTo = '#e6eee1';
      cfg.mascot.variant = 'sleepyhead';
      cfg.mascot.animation = 'calm';
      cfg.content.intro.eyebrow = 'A LITTLE THING, GROWN WITH CARE';
      cfg.content.intro.title = 'Something gentle.';
      cfg.content.intro.copy = 'A quiet corner of the day, saved just for you.';
      cfg.content.hero.eyebrow = 'GROWING ON MY MIND';
      cfg.content.hero.heading = 'Some things';
      cfg.content.hero.emphasis = 'bloom slowly.';
      break;
    case 'scrapbook':
      setTheme('rose-gold');
      cfg.layout.transition = 'scale';
      cfg.layout.order = ['gallery', 'notes', 'compliments', 'scratch', 'confession', 'letter', 'game', 'meter'];
      cfg.mascot.variant = 'pink';
      cfg.mascot.animation = 'lively';
      cfg.effects.hearts = true;
      cfg.effects.floating = true;
      cfg.content.intro.eyebrow = 'A FEW MEMORIES, A LITTLE COURAGE';
      cfg.content.intro.title = 'Our little scrapbook.';
      cfg.content.intro.copy = 'A handful of moments and one thing I wanted to say.';
      cfg.content.hero.heading = 'Kept a few';
      cfg.content.hero.emphasis = 'moments for you.';
      cfg.content.gallery.caption = 'little pieces of a story i like';
      break;
    case 'classic':
    default:
      cfg.mascot.variant = 'classic';
      break;
  }
  return cfg;
}
