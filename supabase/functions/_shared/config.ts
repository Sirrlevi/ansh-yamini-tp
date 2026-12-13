/**
 * Proposal configuration: the single source of truth shared by
 *   - the React editor (validation before saving / publishing),
 *   - the public renderer (validation before rendering),
 *   - Supabase Edge Functions (validation before publishing).
 *
 * Runtime-neutral on purpose: it only imports `zod` (mapped in
 * supabase/functions/deno.json for Deno and resolved from node_modules by Vite).
 *
 * SECURITY: every object is `.strict()`, so unknown keys are rejected. There is no
 * field that can carry a creator credit, HTML, scripts or URLs. Images are referenced
 * only by `builtin:<name>` or `asset:<uuid>` and are resolved server-side.
 */
import { z } from 'zod';

/** Permanent creator credit. Hard-coded, never read from user data. */
export const CREATOR_CREDIT = 'Designed & built by Neeraj.';

export const TEMPLATE_KEY = 'classic-interactive';

/** Sections the user may hide / reorder. hero is always first; finale and last always end the story. */
export const MIDDLE_SECTIONS = [
  'confession',
  'compliments',
  'letter',
  'game',
  'scratch',
  'gallery',
  'notes',
  'meter',
] as const;
export type MiddleSectionId = (typeof MIDDLE_SECTIONS)[number];
export const FIXED_SECTIONS = ['hero', 'finale', 'last'] as const;

export const BUILTIN_IMAGES = ['hearts', 'split', 'bows', 'maroon', 'bats'] as const;

export const LIMITS = {
  maxGalleryImages: 15,
  maxImageBytes: 5 * 1024 * 1024,
  maxAudioBytes: 8 * 1024 * 1024,
  maxAssetsPerProposal: 30,
  maxBytesPerProposal: 40 * 1024 * 1024,
  maxDraftsPerUser: 30,
} as const;

export const DURATION_OPTIONS_HOURS = [1, 3, 6, 12, 24] as const;
export const DEFAULT_DURATION_HOURS = 6;
export const MAX_DURATION_HOURS = 24;

const HEX = /^#[0-9a-fA-F]{6}$/;
const hex = z.string().regex(HEX, 'Use a 6-digit hex colour like #c5768d');

/** Plain text only. Control characters are rejected so nothing odd reaches the DOM. */
// eslint-disable-next-line no-control-regex
const NO_CONTROL = /^[^\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]*$/;
const text = (max: number) => z.string().max(max).regex(NO_CONTROL, 'Unsupported characters');
const requiredText = (max: number) => z.string().trim().min(1, 'Required').max(max).regex(NO_CONTROL, 'Unsupported characters');

export const imageRef = z
  .string()
  .regex(/^(builtin:(hearts|split|bows|maroon|bats)|asset:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/, 'Invalid image reference');
export type ImageRef = z.infer<typeof imageRef>;

const section = {
  eyebrow: text(60),
  heading: text(90),
  emphasis: text(90),
  body: text(420),
};

const sectionText = z.object(section).strict();

export const THEME_PRESETS = [
  'soft-pink',
  'lavender-dream',
  'midnight-romance',
  'minimal-white',
  'pastel-hearts',
  'rose-gold',
  'dark-love',
  'custom',
] as const;
export type ThemePreset = (typeof THEME_PRESETS)[number];

export const FONT_CHOICES = {
  heading: ['Cormorant Garamond', 'Playfair Display', 'Lora', 'Caveat', 'Quicksand', 'DM Sans'],
  body: ['DM Sans', 'Nunito', 'Poppins', 'Lora', 'Quicksand'],
} as const;

export const MASCOT_VARIANTS = [
  'classic',
  'sweetheart',
  'sleepyhead',
  'heart',
  'pink',
  'teddy',
  'minimal',
  'none',
] as const;
export type MascotVariantKey = (typeof MASCOT_VARIANTS)[number];

export const TRANSITIONS = ['slide', 'fade', 'scale', 'soft', 'none'] as const;

export const VISUAL_STYLES = ['classic', 'editorial', 'cinematic', 'playful', 'minimal', 'dreamy', 'botanical', 'scrapbook'] as const;
export type ProposalVisualStyle = (typeof VISUAL_STYLES)[number];

export const ColorsSchema = z
  .object({
    primary: hex,
    secondary: hex,
    background: hex,
    text: hex,
    accent: hex,
    button: hex,
    cardBackground: hex,
    highlight: hex,
  })
  .strict();
export type Colors = z.infer<typeof ColorsSchema>;

export const THEME_COLORS: Record<Exclude<ThemePreset, 'custom'>, Colors> = {
  'soft-pink': { primary: '#c5768d', secondary: '#98516a', background: '#fff9f6', text: '#382b34', accent: '#c7a475', button: '#98516a', cardBackground: '#fffdfb', highlight: '#f4dfe5' },
  'lavender-dream': { primary: '#8e78b8', secondary: '#5d4a8a', background: '#f6f2fb', text: '#2f2840', accent: '#c9a7d8', button: '#5d4a8a', cardBackground: '#fdfbff', highlight: '#e6ddf3' },
  'midnight-romance': { primary: '#e08aa5', secondary: '#f2b5c8', background: '#1d1830', text: '#f5ecf2', accent: '#e8c27a', button: '#c0527a', cardBackground: '#2a2342', highlight: '#3a3057' },
  'minimal-white': { primary: '#444444', secondary: '#111111', background: '#ffffff', text: '#1b1b1b', accent: '#9a9a9a', button: '#1b1b1b', cardBackground: '#fafafa', highlight: '#eeeeee' },
  'pastel-hearts': { primary: '#f08aa8', secondary: '#c2587f', background: '#fff4f7', text: '#43303a', accent: '#9bd3c7', button: '#c2587f', cardBackground: '#ffffff', highlight: '#ffdfe8' },
  'rose-gold': { primary: '#b76e79', secondary: '#8a4a55', background: '#fbf1ee', text: '#3b2a2c', accent: '#d4a373', button: '#8a4a55', cardBackground: '#fffaf8', highlight: '#f3dcd6' },
  'dark-love': { primary: '#ff6b8b', secondary: '#ff9db4', background: '#14090e', text: '#f7e9ee', accent: '#f0b429', button: '#c2284f', cardBackground: '#241119', highlight: '#3a1a27' },
};

export const ThemeSchema = z
  .object({
    preset: z.enum(THEME_PRESETS),
    colors: ColorsSchema,
    headingFont: z.enum(FONT_CHOICES.heading),
    bodyFont: z.enum(FONT_CHOICES.body),
    fontWeight: z.enum(['regular', 'medium', 'bold']),
    textSize: z.enum(['small', 'medium', 'large']),
  })
  .strict();

export const BackgroundSchema = z
  .object({
    type: z.enum(['default', 'solid', 'gradient', 'image']),
    solid: hex,
    gradientFrom: hex,
    gradientTo: hex,
    gradientAngle: z.number().int().min(0).max(360),
    image: imageRef.nullable(),
  })
  .strict();

export const EffectsSchema = z
  .object({
    hearts: z.boolean(),
    confetti: z.boolean(),
    floating: z.boolean(),
    reduceMotion: z.boolean(),
  })
  .strict();

export const MascotSchema = z
  .object({
    variant: z.enum(MASCOT_VARIANTS),
    placement: z.enum(['right', 'left']),
    animation: z.enum(['lively', 'calm', 'still']),
  })
  .strict();

export const MusicSchema = z
  .object({
    source: z.enum(['none', 'library', 'upload']),
    libraryId: z.string().regex(/^[a-z0-9-]{1,40}$/).nullable(),
    asset: z.string().regex(/^asset:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/).nullable(),
    volume: z.number().min(0).max(1),
    title: text(60),
  })
  .strict();

const galleryItem = z
  .object({
    image: imageRef,
    caption: text(80),
    focalX: z.number().min(0).max(100),
    focalY: z.number().min(0).max(100),
  })
  .strict();

export const ConfigSchema = z
  .object({
    version: z.literal(1),
    templateKey: z.literal(TEMPLATE_KEY),
    // Defaults keep previously saved drafts and published snapshots compatible.
    visualStyle: z.enum(VISUAL_STYLES).default('classic'),
    names: z
      .object({
        proposedBy: requiredText(40),
        recipient: requiredText(40),
        nickname: text(40),
        personalTitle: text(60),
      })
      .strict(),
    layout: z
      .object({
        order: z.array(z.enum(MIDDLE_SECTIONS)).max(MIDDLE_SECTIONS.length),
        hidden: z.array(z.enum(MIDDLE_SECTIONS)).max(MIDDLE_SECTIONS.length),
        transition: z.enum(TRANSITIONS),
      })
      .strict(),
    theme: ThemeSchema,
    background: BackgroundSchema,
    effects: EffectsSchema,
    mascot: MascotSchema,
    music: MusicSchema,
    content: z
      .object({
        intro: z.object({ eyebrow: text(60), title: text(60), copy: text(160), button: text(40), hint: text(80) }).strict(),
        hero: sectionText.extend({ image: imageRef.nullable() }).strict(),
        confession: sectionText.extend({ script: text(80), image: imageRef.nullable() }).strict(),
        compliments: sectionText.extend({
          cards: z.array(z.object({ icon: text(4), title: text(40), text: text(160) }).strict()).min(1).max(6),
        }).strict(),
        letter: sectionText.extend({ reveal: text(260), image: imageRef.nullable() }).strict(),
        game: sectionText.strict(),
        scratch: sectionText.extend({ line1: text(80), line2: text(80) }).strict(),
        gallery: sectionText.extend({
          caption: text(120),
          layout: z.enum(['grid', 'stack']),
          items: z.array(galleryItem).max(LIMITS.maxGalleryImages),
        }).strict(),
        notes: sectionText.extend({ notes: z.array(text(200)).min(1).max(6) }).strict(),
        meter: sectionText.strict(),
        finale: sectionText.extend({
          yesLabel: text(40),
          maybeLabel: text(40),
          noLabel: text(40),
          yesReply: text(260),
          maybeReply: text(260),
          noReply: text(260),
          signature: text(60),
        }).strict(),
        last: sectionText.extend({ signature: text(60) }).strict(),
      })
      .strict(),
  })
  .strict()
  .superRefine((cfg, ctx) => {
    const seen = new Set<string>();
    for (const id of cfg.layout.order) {
      if (seen.has(id)) ctx.addIssue({ code: 'custom', path: ['layout', 'order'], message: `Duplicate section ${id}` });
      seen.add(id);
    }
    if (new Set(cfg.layout.hidden).size !== cfg.layout.hidden.length) {
      ctx.addIssue({ code: 'custom', path: ['layout', 'hidden'], message: 'Duplicate hidden section' });
    }
    if (cfg.music.source === 'upload' && !cfg.music.asset) {
      ctx.addIssue({ code: 'custom', path: ['music', 'asset'], message: 'Choose an uploaded track' });
    }
    if (cfg.music.source === 'library' && !cfg.music.libraryId) {
      ctx.addIssue({ code: 'custom', path: ['music', 'libraryId'], message: 'Choose a library track' });
    }
    const t = cfg.theme.colors;
    if (contrastRatio(t.text, t.background) < 3) {
      ctx.addIssue({ code: 'custom', path: ['theme', 'colors', 'text'], message: 'Text colour is too close to the background (contrast below 3:1).' });
    }
  });

export type ProposalConfig = z.infer<typeof ConfigSchema>;

/* ------------------------------------------------------------------ */
/* Colour helpers (WCAG relative luminance)                            */
/* ------------------------------------------------------------------ */

function channel(v: number): number {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

export function luminance(color: string): number {
  const n = parseInt(color.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Black or white, whichever reads better on `background`. */
export function readableOn(background: string): string {
  return contrastRatio('#ffffff', background) >= contrastRatio('#111111', background) ? '#ffffff' : '#111111';
}

export function mixColors(a: string, b: string, weightA: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const mix = (shift: number) => Math.round(((pa >> shift) & 255) * weightA + ((pb >> shift) & 255) * (1 - weightA));
  return '#' + [16, 8, 0].map((s) => mix(s).toString(16).padStart(2, '0')).join('');
}

/* ------------------------------------------------------------------ */
/* Defaults                                                            */
/* ------------------------------------------------------------------ */

/** Template default content. Contains NO personal names: {name} / {from} tokens are filled at render time. */
export function defaultConfig(names?: Partial<ProposalConfig['names']>): ProposalConfig {
  return {
    version: 1,
    templateKey: TEMPLATE_KEY,
    visualStyle: 'classic',
    names: {
      proposedBy: names?.proposedBy ?? 'Me',
      recipient: names?.recipient ?? 'You',
      nickname: names?.nickname ?? '',
      personalTitle: names?.personalTitle ?? '',
    },
    layout: { order: [...MIDDLE_SECTIONS], hidden: [], transition: 'slide' },
    theme: {
      preset: 'soft-pink',
      colors: { ...THEME_COLORS['soft-pink'] },
      headingFont: 'Cormorant Garamond',
      bodyFont: 'DM Sans',
      fontWeight: 'regular',
      textSize: 'medium',
    },
    background: { type: 'default', solid: '#fff9f6', gradientFrom: '#fff9f6', gradientTo: '#f4dfe5', gradientAngle: 160, image: null },
    effects: { hearts: false, confetti: false, floating: false, reduceMotion: false },
    mascot: { variant: 'classic', placement: 'right', animation: 'lively' },
    music: { source: 'none', libraryId: null, asset: null, volume: 0.45, title: '' },
    content: {
      intro: {
        eyebrow: 'SOMETHING I WANTED TO TELL YOU',
        title: 'I have a question.',
        copy: 'No occasion. Just something I’ve been meaning to say.',
        button: 'Open your little note',
        hint: 'No big speech. Just a little honesty.',
      },
      hero: {
        eyebrow: 'A LITTLE NOTE · JUST FOR YOU',
        heading: '{name},',
        emphasis: 'there’s something...',
        body: 'I’ve been meaning to tell you something, and I’d rather say it properly than hide it behind another joke.',
        image: 'builtin:hearts',
      },
      confession: {
        eyebrow: 'NOT A JOKE THIS TIME',
        script: 'Something I wanted you to know.',
        heading: 'I’ve started',
        emphasis: 'liking you.',
        body: 'I like talking to you, I like the little moments, and I’ve found myself wanting to know you better. So I thought I’d be honest.',
        image: null,
      },
      compliments: {
        eyebrow: 'A FEW THINGS I ADMIRE',
        heading: 'A few things I',
        emphasis: 'like about you.',
        body: 'Tap each card. I mean every word.',
        cards: [
          { icon: '✧', title: 'The smile', text: 'It has a way of making an ordinary moment better.' },
          { icon: '♡', title: 'Your vibe', text: 'There is something about the way you are that stands out.' },
          { icon: '✦', title: 'Talking to you', text: 'I keep wanting the conversation to last a little longer.' },
        ],
      },
      letter: {
        eyebrow: 'THERE’S ONE THING I WANT TO ASK',
        heading: 'A tiny letter.',
        emphasis: 'A real question.',
        body: 'Tap the letter to read my question',
        reveal: 'Would you like to be my girlfriend? I’d really like that. Take your time — there’s no pressure.',
        image: null,
      },
      game: {
        eyebrow: 'A LITTLE INTERMISSION',
        heading: 'Catch a little',
        emphasis: 'something sweet.',
        body: 'Catch 10 little hearts. Consider this my very unscientific way of saying I like you.',
      },
      scratch: {
        eyebrow: 'A LITTLE HONESTY',
        heading: 'Something I was',
        emphasis: 'too shy to say.',
        body: 'There’s one sentence under here.',
        line1: 'I like you, {name}.',
        line2: 'Would you be my girlfriend?',
      },
      gallery: {
        eyebrow: 'A LITTLE POCKET OF CUTE',
        heading: 'A tiny collection of',
        emphasis: 'cute things.',
        body: 'A little softness for the middle of your day.',
        caption: 'a tiny collection of things that made me smile',
        layout: 'grid',
        items: [
          { image: 'builtin:hearts', caption: '', focalX: 50, focalY: 50 },
          { image: 'builtin:split', caption: '', focalX: 50, focalY: 50 },
          { image: 'builtin:bows', caption: '', focalX: 50, focalY: 50 },
          { image: 'builtin:maroon', caption: '', focalX: 50, focalY: 50 },
          { image: 'builtin:bats', caption: '', focalX: 50, focalY: 50 },
        ],
      },
      notes: {
        eyebrow: 'A FEW THINGS I WANTED TO SAY',
        heading: 'A few little',
        emphasis: 'reasons.',
        body: 'Open whichever note you like.',
        notes: [
          'I like how easy it is to smile when I am talking to you.',
          'I keep finding little reasons to want to know you better.',
          'I would like to make a memory with you, one simple date at a time.',
        ],
      },
      meter: {
        eyebrow: 'ONE THING I WANT YOU TO KNOW',
        heading: 'Your answer can be',
        emphasis: 'whenever you’re ready.',
        body: 'No pressure. Your comfort comes first.',
      },
      finale: {
        eyebrow: 'SO, HERE’S MY QUESTION',
        heading: '{name}, would you',
        emphasis: 'be my girlfriend?',
        body: 'I like you, and I’d love to see where this could go with you. Only if you feel the same. No pressure — I just wanted to ask honestly.',
        signature: 'Proposed by {from}',
        yesLabel: 'Yes, I’d like that ♡',
        maybeLabel: 'I need a little time',
        noLabel: 'I don’t feel the same',
        yesReply: 'You just made me smile. Let’s plan something nice together — no rush, just something we can both look forward to. ♡',
        maybeReply: 'That’s completely okay. Take all the time you need. You don’t owe me an answer right now. ♡',
        noReply: 'Thank you for being honest with me. I respect how you feel, and I won’t make it awkward. ♡',
      },
      last: {
        eyebrow: 'ONE LAST NOTE',
        heading: 'Whatever your answer,',
        emphasis: 'thank you for reading.',
        body: 'I just wanted to be honest with you. You don’t owe me anything — I respect whatever you feel.',
        signature: 'with a little courage, — {from}',
      },
    },
  };
}

/** The personal demo: template defaults + the names that used to live in names.json. */
export function demoConfig(names: { proposedBy: string; proposalFor: string }): ProposalConfig {
  const cfg = defaultConfig({ proposedBy: names.proposedBy, recipient: names.proposalFor });
  cfg.music = { source: 'library', libraryId: 'demo-high-on-you', asset: null, volume: 0.45, title: 'High On You' };
  return cfg;
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

export function resolveSectionOrder(layout: ProposalConfig['layout']): { id: string; hidden: boolean }[] {
  const middle = [...layout.order, ...MIDDLE_SECTIONS.filter((id) => !layout.order.includes(id))];
  const ids = ['hero', ...middle, 'finale', 'last'];
  return ids.map((id) => ({ id, hidden: layout.hidden.includes(id as MiddleSectionId) }));
}

const ASSET_REF = /^asset:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;

/** All user-uploaded asset ids referenced by a config. */
export function collectAssetIds(cfg: ProposalConfig): string[] {
  const refs: (string | null | undefined)[] = [
    cfg.background.image,
    cfg.music.asset,
    cfg.content.hero.image,
    cfg.content.confession.image,
    cfg.content.letter.image,
    ...cfg.content.gallery.items.map((i) => i.image),
  ];
  const ids = new Set<string>();
  for (const ref of refs) {
    const m = ref ? ASSET_REF.exec(ref) : null;
    if (m) ids.add(m[1]);
  }
  return [...ids];
}

/** Drop references to assets that no longer exist (e.g. after expiry cleanup). Pure; returns a new object. */
export function pruneMissingAssets(cfg: ProposalConfig, existing: Set<string>): ProposalConfig {
  const keep = (ref: string | null): string | null => {
    const m = ref ? ASSET_REF.exec(ref) : null;
    return m && !existing.has(m[1]) ? null : ref;
  };
  const copy: ProposalConfig = structuredClone(cfg);
  copy.background.image = keep(copy.background.image);
  if (copy.background.type === 'image' && !copy.background.image) copy.background.type = 'default';
  copy.content.hero.image = keep(copy.content.hero.image);
  copy.content.confession.image = keep(copy.content.confession.image);
  copy.content.letter.image = keep(copy.content.letter.image);
  copy.content.gallery.items = copy.content.gallery.items.filter((i) => keep(i.image) !== null);
  if (copy.music.asset && keep(copy.music.asset) === null) {
    copy.music = { ...copy.music, source: 'none', asset: null };
  }
  return copy;
}

/**
 * Build the snapshot stored at publish time. The credit is NOT part of the snapshot:
 * renderers always print CREATOR_CREDIT themselves, so no stored value could change it.
 */
export function buildSnapshot(input: unknown): ProposalConfig {
  return ConfigSchema.parse(input);
}

/** Returns a list of human-readable problems, or [] when the config is valid. */
export function validateConfig(input: unknown): string[] {
  const result = ConfigSchema.safeParse(input);
  if (result.success) return [];
  return result.error.issues.map((i) => `${i.path.join('.') || 'config'}: ${i.message}`);
}
