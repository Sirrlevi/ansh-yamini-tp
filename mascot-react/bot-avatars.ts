import { renderAvatarSvg, validateAvatar, type AvatarDefinition } from 'open-bot-avatar';

type BotShape = 'puff' | 'bun' | 'mimi' | 'lovebug' | 'twinkle';

const rawDefinitions = {
  puff: {
    version: 1,
    id: 'puff',
    name: 'Puff',
    body: {
      path: 'M50 13 C58 13 65 18 68 27 C72 24 77 23 82 25 C90 28 94 35 93 43 C92 52 85 58 76 58 L24 58 C14 58 7 51 7 42 C7 33 14 26 23 25 C28 24 32 26 35 29 C38 19 43 13 50 13 Z'
    },
    eyes: { x: 50, y: 42, spacing: 20, scale: 1.12 }
  },
  bun: {
    version: 1,
    id: 'bun',
    name: 'Bun',
    body: {
      path: 'M50 30 C34 30 21 42 21 60 C21 77 33 88 50 88 C67 88 79 77 79 60 C79 42 66 30 50 30 Z M31 43 C26 31 25 18 29 10 C33 7 40 8 43 14 C46 23 45 34 42 43 Z M58 43 C55 34 54 23 57 14 C60 8 67 7 71 10 C75 18 74 31 69 43 Z'
    },
    eyes: { x: 50, y: 61, spacing: 17, scale: 1.12 }
  },
  mimi: {
    version: 1,
    id: 'mimi',
    name: 'Mimi',
    body: {
      path: 'M18 45 C18 33 26 25 39 24 L31 11 C29 7 33 7 37 8 L50 21 L63 8 C67 7 71 8 69 12 L61 24 C74 26 82 34 82 46 C82 63 69 74 50 74 C31 74 18 63 18 45 Z'
    },
    eyes: { x: 50, y: 48, spacing: 18, scale: 1.12 }
  },
  lovebug: {
    version: 1,
    id: 'lovebug',
    name: 'Lovebug',
    body: {
      path: 'M50 84 C43 77 13 56 13 34 C13 20 23 11 36 11 C43 11 48 15 50 22 C53 15 58 11 65 11 C78 11 87 20 87 34 C87 56 57 77 50 84 Z'
    },
    eyes: { x: 50, y: 42, spacing: 18, scale: 1.12 }
  },
  twinkle: {
    version: 1,
    id: 'twinkle',
    name: 'Twinkle',
    body: {
      path: 'M50 10 C54 10 57 17 60 26 C62 33 66 35 74 33 C83 30 90 32 91 38 C92 44 85 49 77 54 C70 58 68 63 71 72 C74 81 72 88 66 89 C60 90 55 83 50 76 C45 83 40 90 34 89 C28 88 26 81 29 72 C32 63 30 58 23 54 C15 49 8 44 9 38 C10 32 17 30 26 33 C34 35 38 33 40 26 C43 17 46 10 50 10 Z'
    },
    eyes: { x: 50, y: 50, spacing: 18, scale: 1.08 }
  }
} satisfies Record<BotShape, AvatarDefinition>;

function checked(definition: AvatarDefinition): AvatarDefinition {
  const result = validateAvatar(definition);
  if (!result.ok) {
    throw new Error('Invalid mascot avatar: ' + JSON.stringify(result.errors));
  }
  return result.value;
}

export const BOT_AVATARS: Record<BotShape, AvatarDefinition> = {
  puff: checked(rawDefinitions.puff),
  bun: checked(rawDefinitions.bun),
  mimi: checked(rawDefinitions.mimi),
  lovebug: checked(rawDefinitions.lovebug),
  twinkle: checked(rawDefinitions.twinkle)
};

type Skin = { shape: BotShape; color: string; eyeColor: string };

const skins: Record<string, Skin> = {
  classic: { shape: 'puff', color: '#C5E3EA', eyeColor: '#43515A' },
  sweetheart: { shape: 'lovebug', color: '#F0B9C8', eyeColor: '#60414B' },
  sleepyhead: { shape: 'bun', color: '#D9C9EF', eyeColor: '#51465E' },
  heart: { shape: 'twinkle', color: '#F0D38D', eyeColor: '#5C4B30' },
  pink: { shape: 'mimi', color: '#D9C4EE', eyeColor: '#4C4357' },
  teddy: { shape: 'mimi', color: '#DFC5A7', eyeColor: '#594638' },
  minimal: { shape: 'puff', color: '#D5DFE3', eyeColor: '#4D5960' }
};

export const MASCOT_PICKER_CHOICES = [
  { value: 'classic', shape: 'puff', title: 'Puff', subtitle: 'a little cloud' },
  { value: 'sweetheart', shape: 'lovebug', title: 'Lovebug', subtitle: 'soft little heart' },
  { value: 'sleepyhead', shape: 'bun', title: 'Bun', subtitle: 'the sleepy bunny' },
  { value: 'heart', shape: 'twinkle', title: 'Twinkle', subtitle: 'tiny star energy' },
  { value: 'pink', shape: 'mimi', title: 'Mimi', subtitle: 'the round-eared cat' }
] as const;

export function getCanonicalMascotVariant(variant: string): string {
  if (variant === 'teddy') return 'pink';
  if (variant === 'minimal') return 'classic';
  return variant;
}

export function getMascotSkin(variant = 'classic') {
  const skin = skins[variant] ?? skins.classic;
  return {
    definition: BOT_AVATARS[skin.shape],
    color: skin.color,
    eyeColor: skin.eyeColor,
    shape: skin.shape
  };
}

export function getMascotPreviewDataUrl(variant: string): string {
  const skin = getMascotSkin(variant);
  const svg = renderAvatarSvg(skin.definition, {
    size: 112,
    color: skin.color,
    eyeColor: skin.eyeColor,
    depth: 7,
    reducedMotion: true
  });
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}
