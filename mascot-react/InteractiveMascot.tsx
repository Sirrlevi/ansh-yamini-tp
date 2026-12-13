'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useCallback, useEffect, useRef, useState } from 'react';
import { mountAvatar, type MountedAvatar } from 'open-bot-avatar/dom';
import { fluffy } from 'open-bot-avatar/materials/fluffy';
import { getMascotSkin } from './bot-avatars.ts';

export type MascotMood =
  | 'idle' | 'happy' | 'love' | 'curious' | 'sleepy'
  | 'wave' | 'shy' | 'thinking' | 'celebrate'
  | 'laughing' | 'crying' | 'blushing' | 'surprised' | 'dancing';

export type MascotState =
  | 'IDLE' | 'TRACKING' | 'CURIOUS' | 'INTERACTIVE' | 'WANDERING';

export type MascotVariant =
  | 'classic' | 'sweetheart' | 'sleepyhead' | 'heart'
  | 'pink' | 'teddy' | 'minimal' | 'none';

export interface InteractiveMascotProps {
  initiallyVisible?: boolean;
  variant?: MascotVariant;
  placement?: 'left' | 'right';
  label?: string;
  wandering?: boolean;
  emotes?: boolean;
  still?: boolean;
  onMoodChange?: (mood: MascotMood, state: MascotState) => void;
}

type Particle = {
  id: number;
  symbol: string;
  x: number;
  delay: number;
  rotation: number;
  size: number;
};

type MascotApi = {
  react: (kind: string, options?: { message?: string; mood?: MascotMood }) => void;
  setMood: (mood: MascotMood, message?: string) => void;
  say: (message: string) => void;
  show: () => void;
  hide: () => void;
};

declare global {
  interface Window {
    YaminiMascot?: MascotApi;
  }
}

const MOODS: MascotMood[] = [
  'idle', 'happy', 'love', 'curious', 'sleepy', 'wave',
  'shy', 'thinking', 'celebrate', 'laughing', 'crying',
  'blushing', 'surprised', 'dancing'
];

const MOOD_EMOTES: Partial<Record<MascotMood, string>> = {
  happy: '☺', love: '💗', curious: '？', sleepy: 'Zzz', wave: '👋',
  shy: '🌸', thinking: '💭', celebrate: '✨', laughing: '😂',
  crying: '💧', blushing: '🌷', surprised: '✦', dancing: '♫'
};

const REACTIONS: Record<string, { mood: MascotMood; messages: string[] }> = {
  hello: { mood: 'wave', messages: ['oh, hi there ♡', 'i was waiting for you', 'hello, little human'] },
  love: { mood: 'love', messages: ['a little love, just for you', 'sending the biggest tiny hug', 'you deserve all the hearts'] },
  success: { mood: 'celebrate', messages: ['you did it!!', 'that deserves a tiny celebration', 'look at you go ✨'] },
  cute: { mood: 'happy', messages: ['that was adorable', 'hehe, cute', 'i saw that ♡'] },
  curious: { mood: 'curious', messages: ['what are we looking at?', 'hmm... interesting', 'tell me more'] },
  sleepy: { mood: 'sleepy', messages: ['tiny recharge break?', 'just resting for a moment', 'cozy mode activated'] },
  shy: { mood: 'blushing', messages: ['oh stop, you are making me blush', 'well... thank you ♡', 'hehe, shy now'] },
  blush: { mood: 'blushing', messages: ['a little flustered now 🌷', 'you are making me blush'] },
  blushing: { mood: 'blushing', messages: ['a little flustered now 🌷', 'you are making me blush'] },
  laugh: { mood: 'laughing', messages: ['hehehehe', 'that was actually funny', 'i cannot stop giggling'] },
  laughing: { mood: 'laughing', messages: ['hehehehe', 'tiny giggle attack', 'that made my day'] },
  cry: { mood: 'crying', messages: ['a tiny tear, then a tiny hug', 'oh no, feeling a little soft'] },
  crying: { mood: 'crying', messages: ['a tiny tear, then a tiny hug', 'sending a gentle little hug'] },
  surprise: { mood: 'surprised', messages: ['oh!', 'wait, what was that?', 'did not see that coming ✦'] },
  surprised: { mood: 'surprised', messages: ['oh!', 'did not see that coming ✦'] },
  dance: { mood: 'dancing', messages: ['tiny dance break!', 'this song has a good feeling', 'shall we dance?'] },
  dancing: { mood: 'dancing', messages: ['tiny dance break!', 'this song has a good feeling'] },
  thinking: { mood: 'thinking', messages: ['hmm, let me think', 'one tiny thought...', 'i have a feeling about this'] },
  wave: { mood: 'wave', messages: ['this way!', 'come along ♡', 'on to the next little thing'] },
  gallery: { mood: 'curious', messages: ['these are ridiculously cute', 'which one is your favourite?', 'tiny sticker appreciation club'] },
  notes: { mood: 'blushing', messages: ['a little note worth keeping ♡', 'that one is worth keeping', 'i like this part'] },
  game: { mood: 'laughing', messages: ['quick, catch it!', 'you are getting good at this', 'another one!'] },
  music: { mood: 'dancing', messages: ['oh, this song', 'little soundtrack moment ♡', 'i approve of this one'] },
  tap: { mood: 'love', messages: ['boop!', 'you found me', 'one heart for you', 'hehe ♡'] }
};

const pick = <T,>(items: readonly T[]): T =>
  items[Math.floor(Math.random() * items.length)];

export function InteractiveMascot({
  initiallyVisible = true,
  variant = 'classic',
  placement = 'right',
  label = 'A tiny interactive mascot',
  wandering = true,
  emotes = true,
  still = false,
  onMoodChange
}: InteractiveMascotProps) {
  const reducedMotion = useReducedMotion();
  const isReducedMotion = reducedMotion === true || still;
  const mascotRef = useRef<HTMLDivElement>(null);
  const avatarHostRef = useRef<HTMLDivElement>(null);
  const avatarRef = useRef<MountedAvatar | null>(null);
  const lastHoverTargetRef = useRef<Element | null>(null);
  const lastHoverAtRef = useRef(0);
  const lastReactionRef = useRef(0);
  const machineStateRef = useRef<MascotState>('IDLE');
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const speechTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const moodTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reactRef = useRef<((kind: string, options?: { message?: string; mood?: MascotMood }) => void) | null>(null);

  const [visible, setVisible] = useState(initiallyVisible);
  const [hasAppeared, setHasAppeared] = useState(initiallyVisible);
  const [mood, setMoodState] = useState<MascotMood>('idle');
  const [machineState, setMachineState] = useState<MascotState>('IDLE');
  const [message, setMessage] = useState('');
  const [particles, setParticles] = useState<Particle[]>([]);
  const [emote, setEmote] = useState<{ id: number; symbol: string } | null>(null);
  const [dragging, setDragging] = useState(false);
  const skin = getMascotSkin(variant);
  machineStateRef.current = machineState;

  const clearTimer = useCallback((timer: ReturnType<typeof setTimeout> | null) => {
    if (timer) clearTimeout(timer);
  }, []);

  const say = useCallback((text: string) => {
    if (!text) return;
    setMessage(text.slice(0, 120));
    clearTimer(speechTimerRef.current);
    speechTimerRef.current = setTimeout(() => setMessage(''), 3500);
  }, [clearTimer]);

  const spawnHearts = useCallback((amount = 7) => {
    if (isReducedMotion) return;
    const symbolsByShape: Record<string, string[]> = {
      puff: ['☁', '·', '✧'],
      bun: ['♡', '✿', '·'],
      mimi: ['✦', '·', '⌁'],
      lovebug: ['♡', '♥', '♡'],
      twinkle: ['✦', '⋆', '✧']
    };
    const symbols = symbolsByShape[skin.shape] ?? symbolsByShape.puff;
    const now = Date.now();
    const next: Particle[] = Array.from({ length: Math.min(amount, 14) }, (_, index) => ({
      id: now + index + Math.floor(Math.random() * 10000),
      symbol: pick(symbols),
      x: Math.random() * 100,
      delay: Math.random() * 0.18,
      rotation: Math.random() * 42 - 21,
      size: 13 + Math.random() * 13
    }));
    setParticles((current) => [...current, ...next].slice(-28));
    const ids = new Set(next.map((particle) => particle.id));
    timersRef.current.push(setTimeout(() => {
      setParticles((current) => current.filter((particle) => !ids.has(particle.id)));
    }, 1750));
  }, [isReducedMotion, skin.shape]);

  const react = useCallback((
    kind: string,
    options?: { message?: string; mood?: MascotMood }
  ) => {
    const preset = REACTIONS[kind] ?? REACTIONS.tap;
    const nextMood = options?.mood ?? preset.mood;
    setMachineState('INTERACTIVE');
    setMoodState(nextMood);
    say(options?.message ?? pick(preset.messages));
    const symbol = MOOD_EMOTES[nextMood];
    if (symbol) setEmote({ id: Date.now(), symbol });
    if (nextMood === 'love' || nextMood === 'celebrate' || nextMood === 'laughing' || kind === 'tap') {
      spawnHearts(kind === 'tap' ? 6 : 9);
    }
    lastReactionRef.current = Date.now();
    clearTimer(moodTimerRef.current);
    moodTimerRef.current = setTimeout(() => {
      setMachineState('IDLE');
      setMoodState('idle');
      moodTimerRef.current = null;
    }, 3200);
  }, [clearTimer, say, spawnHearts]);
  reactRef.current = react;

  const setMood = useCallback((nextMood: MascotMood, text?: string) => {
    setMachineState('INTERACTIVE');
    setMoodState(nextMood);
    const symbol = MOOD_EMOTES[nextMood];
    if (symbol) setEmote({ id: Date.now(), symbol });
    if (text) say(text);
    clearTimer(moodTimerRef.current);
    moodTimerRef.current = setTimeout(() => {
      setMachineState('IDLE');
      setMoodState('idle');
      moodTimerRef.current = null;
    }, 3200);
  }, [clearTimer, say]);

  const show = useCallback(() => {
    setHasAppeared(true);
    setVisible(true);
    react('hello', { message: 'hi, i am right here ♡' });
  }, [react]);

  const hide = useCallback(() => {
    setVisible(false);
    setMessage('');
    setParticles([]);
    setEmote(null);
  }, []);

  useEffect(() => {
    const api: MascotApi = {
      react,
      setMood: (nextMood, text) => {
        if (MOODS.includes(nextMood)) setMood(nextMood, text);
      },
      say,
      show,
      hide
    };
    window.YaminiMascot = api;
    const onCustomReaction = (event: Event) => {
      const detail = (event as CustomEvent<{ mood?: MascotMood; message?: string; type?: string }>).detail;
      if (!detail) return;
      if (detail.type) react(detail.type, detail);
      else if (detail.mood && MOODS.includes(detail.mood)) react(detail.mood, detail);
    };
    window.addEventListener('yamini-mascot:react', onCustomReaction);
    return () => {
      window.removeEventListener('yamini-mascot:react', onCustomReaction);
      if (window.YaminiMascot === api) delete window.YaminiMascot;
    };
  }, [hide, react, say, setMood, show]);

  useEffect(() => {
    const start = document.getElementById('start');
    if (!start) return;
    const onStart = () => {
      timersRef.current.push(setTimeout(show, 650));
    };
    start.addEventListener('click', onStart);
    return () => start.removeEventListener('click', onStart);
  }, [show]);

  useEffect(() => {
    if (!visible) return;
    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch' || !mascotRef.current) return;
      const rect = mascotRef.current.getBoundingClientRect();
      const dx = event.clientX - (rect.left + rect.width * 0.5);
      const dy = event.clientY - (rect.top + rect.height * 0.45);
      const distance = Math.hypot(dx, dy);
      const hovered = event.target instanceof Element
        ? event.target.closest('.gallery-button, .compliment-card, #balloon, #measure, .envelope-button')
        : null;
      if (hovered && hovered !== lastHoverTargetRef.current && Date.now() - lastHoverAtRef.current > 1200) {
        lastHoverTargetRef.current = hovered;
        lastHoverAtRef.current = Date.now();
        if (hovered.classList.contains('gallery-button')) reactRef.current?.('gallery', { message: 'ooh, look at these little things ♡' });
        else if (hovered.classList.contains('compliment-card')) reactRef.current?.('blush', { message: 'you are making me blush' });
        else if (hovered.id === 'balloon') reactRef.current?.('curious', { message: 'are we opening that?' });
        else if (hovered.id === 'measure') reactRef.current?.('thinking', { message: 'trying to find the right words...' });
        else if (hovered.classList.contains('envelope-button')) reactRef.current?.('notes', { message: 'a tiny secret note?' });
      } else if (!hovered) {
        lastHoverTargetRef.current = null;
      }

      if (machineStateRef.current !== 'INTERACTIVE') {
        if (distance < 190) {
          setMachineState('CURIOUS');
          setMoodState('curious');
        } else if (machineStateRef.current === 'CURIOUS' || machineStateRef.current === 'TRACKING') {
          setMachineState('IDLE');
          setMoodState((current) => current === 'curious' ? 'idle' : current);
        }
      }
    };
    const onPointerLeave = () => {
      lastHoverTargetRef.current = null;
      if (machineStateRef.current === 'CURIOUS' || machineStateRef.current === 'TRACKING') {
        setMachineState('IDLE');
        setMoodState((current) => current === 'curious' ? 'idle' : current);
      }
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onPointerLeave);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      document.documentElement.removeEventListener('pointerleave', onPointerLeave);
    };
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    let lastScrollY = window.scrollY;
    let lastReacted = 0;
    const onScroll = () => {
      const current = window.scrollY;
      const direction = current > lastScrollY ? 'down' : 'up';
      lastScrollY = current;
      const now = Date.now();
      if (now - lastReacted < 1100) return;
      lastReacted = now;
      if (direction === 'down') react('wave', { message: 'look at you go ♡' });
      else react('curious', { message: 'going back for a look?' });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    const slides = document.getElementById('slides');
    let lastSlideOffset = slides?.scrollLeft ?? 0;
    let lastSlideIndex = slides
      ? Math.round(slides.scrollLeft / Math.max(slides.clientWidth, 1))
      : 0;
    let slideReactionTimer: ReturnType<typeof setTimeout> | null = null;
    const onSlidesScroll = () => {
      if (!slides) return;
      const nextOffset = slides.scrollLeft;
      const nextIndex = Math.round(nextOffset / Math.max(slides.clientWidth, 1));
      if (nextIndex === lastSlideIndex || Math.abs(nextOffset - lastSlideOffset) < 8) return;
      const direction = nextOffset > lastSlideOffset ? 'next' : 'previous';
      lastSlideOffset = nextOffset;
      lastSlideIndex = nextIndex;
      clearTimer(slideReactionTimer);
      slideReactionTimer = setTimeout(() => {
        const slideMessages: Record<number, { type: string; message: string }> = {
          0: { type: 'hello', message: 'the little note begins ♡' },
          1: { type: 'love', message: 'i wanted you to know something' },
          2: { type: 'blush', message: 'you are making me blush too' },
          3: { type: 'cry', message: 'a whole lot of love in one tiny letter… happy tears ♡' },
          4: { type: 'laugh', message: 'quick, catch a little sparkle!' },
          5: { type: 'surprise', message: 'ooh, what is hiding underneath?' },
          6: { type: 'gallery', message: 'tiny sticker appreciation club' },
          7: { type: 'blush', message: 'a little note worth keeping ♡' },
          8: { type: 'love', message: 'let me calculate the love...' },
          9: { type: 'shy', message: 'your answer, whenever you are ready ♡' },
          10: { type: 'love', message: 'a little heart, whatever you choose ♡' }
        };
        const reaction = slideMessages[nextIndex];
        if (reaction) react(reaction.type, { message: reaction.message });
        else react('wave', { message: direction === 'next' ? 'one page at a time ♡' : 'looking back?' });
      }, 180);
    };
    slides?.addEventListener('scroll', onSlidesScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      slides?.removeEventListener('scroll', onSlidesScroll);
      clearTimer(slideReactionTimer);
    };
  }, [clearTimer, react, visible]);

  useEffect(() => {
    if (!visible) return;
    const onClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element) || mascotRef.current?.contains(target)) return;
      const control = target.closest('button, a, [role="button"]');
      if (!control) return;
      const text = (control.getAttribute('aria-label') ?? '') + ' ' + (control.textContent ?? '');
      const labelText = text.toLowerCase();
      const now = Date.now();
      if (now - lastReactionRef.current < 950) return;
      const slide = control.closest('.slide');
      const slideIndex = slide ? Array.from(document.querySelectorAll('.slide')).indexOf(slide) : -1;
      if (control.id === 'goToProposal') react('wave', { message: 'here comes the question ♡' });
      else if (control.id === 'proposalYes') react('love', { message: 'you just made me smile ♡' });
      else if (control.id === 'proposalMaybe') react('thinking', { message: 'take all the time you need' });
      else if (control.id === 'proposalNo') react('wave', { message: 'thank you for being honest' });
      else if (control.classList.contains('gallery-button')) react('gallery');
      else if (control.classList.contains('compliment-card')) react('blush');
      else if (/hug|embrace/.test(labelText)) react('love');
      else if (/balloon|open|wish/.test(labelText) || control.id === 'balloon') react('surprise');
      else if (/catch|collect|heart/.test(labelText) || slideIndex === 4) react('laugh');
      else if (/music|song|playlist/.test(labelText) || control.id === 'musicBtn') react('dance');
      else if (/scratch|reveal/.test(labelText) || slideIndex === 5) react('curious', { message: 'ooh, what is hiding here?' });
      else if (/note|envelope/.test(labelText) || slideIndex === 7) react('blush');
      else if (/measure/.test(labelText) || control.id === 'measure') react('love');
      else if (/next|previous|page|replay|continue/.test(labelText)) react('wave');
      else return;
      lastReactionRef.current = now;
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [react, visible]);

  useEffect(() => {
    if (!visible || !emotes || isReducedMotion) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      timer = setTimeout(() => {
        if (cancelled) return;
        if (!document.hidden) {
          setEmote({ id: Date.now(), symbol: pick(['♡', '✦', '✨', '🎀']) });
          timersRef.current.push(setTimeout(() => setEmote(null), 1900));
        }
        schedule();
      }, 9800 + Math.random() * 9000);
    };
    schedule();
    return () => { cancelled = true; clearTimeout(timer); };
  }, [emotes, isReducedMotion, visible]);

  useEffect(() => {
    if (!visible) return;
    const host = avatarHostRef.current;
    if (!host) return;
    const avatar = mountAvatar(host, {
      definition: skin.definition,
      color: skin.color,
      eyeColor: skin.eyeColor,
      depth: 8,
      material: fluffy,
      followPointer: !still,
      reducedMotion: 'system',
      still,
      state: 'idle',
      mood: 'neutral',
      label: ''
    });
    avatarRef.current = avatar;
    return () => {
      avatar.destroy();
      if (avatarRef.current === avatar) avatarRef.current = null;
    };
  }, [still, variant, visible]);

  useEffect(() => {
    // Keep the renderer's shared thinking/working/done presets off.
    // Each silhouette owns its idle loop and tap reaction in CSS.
    avatarRef.current?.update({ state: 'idle', mood: 'neutral' });
  }, [machineState, mood]);

  useEffect(() => {
    onMoodChange?.(mood, machineState);
  }, [machineState, mood, onMoodChange]);

  useEffect(() => () => {
    timersRef.current.forEach(clearTimeout);
    clearTimer(speechTimerRef.current);
    clearTimer(moodTimerRef.current);
  }, [clearTimer]);

  const handleTap = useCallback(() => {
    react('tap');
  }, [react]);

  if (!visible) {
    if (!hasAppeared) return null;
    return (
      <motion.button
        type="button"
        className="ym-mascot-reopen"
        aria-label="Show the little mascot again"
        onClick={show}
        initial={{ opacity: 0, scale: 0.7 }}
        animate={{ opacity: 1, scale: 1 }}
        whileTap={{ scale: 0.9 }}
      >
        ♡
      </motion.button>
    );
  }

  return (
    <motion.div
      ref={mascotRef}
      className="ym-mascot-fixed"
      data-state={machineState}
      data-mood={mood}
      data-variant={variant}
      data-shape={skin.shape}
      data-animation={still ? 'still' : wandering ? 'lively' : 'calm'}
      data-placement={placement}
      drag={!isReducedMotion}
      dragMomentum={false}
      dragElastic={0.22}
      dragConstraints={{ left: -145, right: 12, top: -120, bottom: 16 }}
      onDragStart={() => setDragging(true)}
      onDragEnd={() => setDragging(false)}
      whileDrag={{ scale: 1.04, cursor: 'grabbing' }}
    >
      <motion.div
        className="ym-mascot-inner"
        animate={{ scale: dragging ? 1.035 : 1 }}
        transition={{ type: 'spring', stiffness: 90, damping: 16, mass: 1.1 }}
      >
        <AnimatePresence>
          {message ? (
            <motion.div
              className="ym-mascot-bubble"
              role="status"
              aria-live="polite"
              initial={{ opacity: 0, y: 9, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 5, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 320, damping: 22 }}
            >
              {message}
            </motion.div>
          ) : null}
        </AnimatePresence>

        <motion.button
          type="button"
          className="ym-mascot-button"
          aria-label={label + '. Tap for a little reaction, or drag to move.'}
          onClick={handleTap}
          whileTap={{ scale: 0.94 }}
        >
          <span className="ym-mascot-character-motion">
            <div className="ym-bot-avatar" ref={avatarHostRef} aria-hidden="true" />
          </span>
        </motion.button>

        <AnimatePresence>
          {particles.map((particle) => (
            <motion.span
              key={particle.id}
              className="ym-heart-particle"
              style={{ left: particle.x + '%', fontSize: particle.size }}
              initial={{ opacity: 0, y: 8, x: 0, scale: 0.35, rotate: 0 }}
              animate={{ opacity: [0, 1, 0], y: -96, x: (particle.x - 50) * 0.7, scale: [0.35, 1.15, 0.8], rotate: particle.rotation }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1.35, delay: particle.delay, ease: [0.2, 0.72, 0.25, 1] }}
            >
              {particle.symbol}
            </motion.span>
          ))}
        </AnimatePresence>

        <AnimatePresence>
          {emote ? (
            <motion.span
              key={emote.id}
              className="ym-floating-emote"
              initial={{ opacity: 0, y: 8, scale: 0.55, rotate: -12 }}
              animate={{ opacity: [0, 1, 1, 0], y: -64, scale: [0.55, 1.08, 0.95], rotate: 8 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1.8, ease: 'easeOut' }}
            >
              {emote.symbol}
            </motion.span>
          ) : null}
        </AnimatePresence>

        <button
          type="button"
          className="ym-mascot-dismiss"
          aria-label="Hide mascot"
          onClick={hide}
          onPointerDown={(event) => event.stopPropagation()}
        >
          ×
        </button>

        <span className="ym-drag-hint" aria-hidden="true">
          {dragging ? 'wheee ♡' : 'tap me ♡'}
        </span>
      </motion.div>
      <span className="ym-machine-state" aria-hidden="true">{machineState}</span>
    </motion.div>
  );
}

export default InteractiveMascot;
