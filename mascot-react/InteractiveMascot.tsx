'use client';

import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'framer-motion';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { gsap } from 'gsap';

export type MascotMood =
  | 'idle' | 'happy' | 'love' | 'curious' | 'sleepy'
  | 'wave' | 'shy' | 'thinking' | 'celebrate';

export type MascotState =
  | 'IDLE' | 'TRACKING' | 'CURIOUS' | 'INTERACTIVE' | 'WANDERING';

export type MascotVariant = 'classic' | 'sweetheart' | 'sleepyhead';

export interface InteractiveMascotProps {
  initiallyVisible?: boolean;
  variant?: MascotVariant;
  label?: string;
  wandering?: boolean;
  emotes?: boolean;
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
  'idle', 'happy', 'love', 'curious', 'sleepy',
  'wave', 'shy', 'thinking', 'celebrate',
];

const REACTIONS: Record<string, { mood: MascotMood; messages: string[] }> = {
  hello: { mood: 'wave', messages: ['oh, hi there ♡', 'i was waiting for you', 'hello, little human'] },
  love: { mood: 'love', messages: ['a little love, just for you', 'sending the biggest tiny hug', 'you deserve all the hearts'] },
  success: { mood: 'celebrate', messages: ['you did it!!', 'that deserves a tiny celebration', 'look at you go ✨'] },
  cute: { mood: 'happy', messages: ['that was adorable', 'hehe, cute', 'i saw that ♡'] },
  curious: { mood: 'curious', messages: ['what are we looking at?', 'hmm... interesting', 'tell me more'] },
  sleepy: { mood: 'sleepy', messages: ['tiny recharge break?', 'just resting my little paws', 'cozy mode activated'] },
  shy: { mood: 'shy', messages: ['oh stop, you are making me blush', 'well... thank you ♡', 'hehe, shy now'] },
  thinking: { mood: 'thinking', messages: ['hmm, let me think', 'one tiny thought...', 'i have a feeling about this'] },
  wave: { mood: 'wave', messages: ['this way!', 'come along ♡', 'on to the next little thing'] },
  gallery: { mood: 'love', messages: ['these are ridiculously cute', 'which one is your favourite?', 'tiny sticker appreciation club'] },
  notes: { mood: 'shy', messages: ['a little note worth keeping ♡', 'that one is worth keeping', 'i like this part'] },
  game: { mood: 'celebrate', messages: ['quick, catch it!', 'you are getting good at this', 'another one!'] },
  music: { mood: 'happy', messages: ['oh, this song', 'little soundtrack moment ♡', 'i approve of this one'] },
  tap: { mood: 'love', messages: ['boop!', 'you found me', 'one heart for you', 'hehe ♡'] },
};

const pick = <T,>(items: readonly T[]): T =>
  items[Math.floor(Math.random() * items.length)];
const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export function InteractiveMascot({
  initiallyVisible = true,
  variant = 'classic',
  label = 'Yamini’s little bear mascot',
  wandering = true,
  emotes = true,
  onMoodChange,
}: InteractiveMascotProps) {
  const reducedMotion = useReducedMotion();
  const isReducedMotion = reducedMotion ?? false;
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '') || 'ym';
  const bodyGradientId = id + '-body-shade';
  const mascotRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const lastPointerRef = useRef({ x: 0, y: 0, time: 0 });
  const lastHoverTargetRef = useRef<Element | null>(null);
  const lastHoverAtRef = useRef(0);
  const machineStateRef = useRef<MascotState>('IDLE');
  const lastReactionRef = useRef(0);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const speechTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const blinkTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wanderingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const trackingResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [visible, setVisible] = useState(initiallyVisible);
  const [hasAppeared, setHasAppeared] = useState(initiallyVisible);
  const [mood, setMoodState] = useState<MascotMood>('idle');
  const [machineState, setMachineState] = useState<MascotState>('IDLE');
  machineStateRef.current = machineState;
  const [message, setMessage] = useState('');
  const [blinking, setBlinking] = useState(false);
  const [eyesWide, setEyesWide] = useState(false);
  const [particles, setParticles] = useState<Particle[]>([]);
  const [emote, setEmote] = useState<{ id: number; symbol: string } | null>(null);
  const [dragging, setDragging] = useState(false);

  const rawPupilX = useMotionValue(0);
  const rawPupilY = useMotionValue(0);
  const rawHeadTilt = useMotionValue(0);
  const rawPointAngle = useMotionValue(0);
  const rawWanderX = useMotionValue(0);
  const rawDragX = useMotionValue(0);
  const rawDragY = useMotionValue(0);
  const pupilX = useSpring(rawPupilX, { stiffness: 230, damping: 25, mass: 0.42 });
  const pupilY = useSpring(rawPupilY, { stiffness: 230, damping: 25, mass: 0.42 });
  const headTilt = useSpring(rawHeadTilt, { stiffness: 150, damping: 23, mass: 0.6 });
  const pointAngle = useSpring(rawPointAngle, { stiffness: 170, damping: 19, mass: 0.5 });
  const wanderX = useSpring(rawWanderX, { stiffness: 90, damping: 16, mass: 1.2 });
  const dragX = useSpring(rawDragX, { stiffness: 200, damping: 28 });
  const dragY = useSpring(rawDragY, { stiffness: 200, damping: 28 });

  const clearTimer = useCallback((timer: ReturnType<typeof setTimeout> | null) => {
    if (timer) clearTimeout(timer);
  }, []);

  const say = useCallback((text: string) => {
    if (!text) return;
    setMessage(text.slice(0, 120));
    clearTimer(speechTimerRef.current);
    speechTimerRef.current = setTimeout(() => setMessage(''), 3500);
  }, [clearTimer]);

  const setMood = useCallback((nextMood: MascotMood, text?: string) => {
    setMoodState(nextMood);
    if (text) say(text);
    onMoodChange?.(nextMood, machineState);
  }, [machineState, onMoodChange, say]);

  const spawnHearts = useCallback((amount = 7) => {
    if (reducedMotion) return;
    const now = Date.now();
    const next: Particle[] = Array.from({ length: Math.min(amount, 14) }, (_, index) => ({
      id: now + index + Math.floor(Math.random() * 10000),
      symbol: pick(['♡', '♥', '🩷', '✦']),
      x: Math.random() * 100,
      delay: Math.random() * 0.18,
      rotation: Math.random() * 42 - 21,
      size: 13 + Math.random() * 13,
    }));
    setParticles((current) => [...current, ...next].slice(-28));
    const ids = new Set(next.map((particle) => particle.id));
    timersRef.current.push(setTimeout(() => {
      setParticles((current) => current.filter((particle) => !ids.has(particle.id)));
    }, 1750));
  }, [reducedMotion]);

  const react = useCallback((
    kind: string,
    options?: { message?: string; mood?: MascotMood },
  ) => {
    const preset = REACTIONS[kind] ?? REACTIONS.tap;
    const nextMood = options?.mood ?? preset.mood;
    setMachineState('INTERACTIVE');
    setMood(nextMood, options?.message ?? pick(preset.messages));
    if (nextMood === 'love' || nextMood === 'celebrate' || kind === 'tap') {
      spawnHearts(kind === 'tap' ? 6 : 9);
    }
    lastReactionRef.current = Date.now();
    timersRef.current.push(setTimeout(() => {
      setMachineState('IDLE');
      setMoodState('idle');
    }, 3200));
  }, [setMood, spawnHearts]);

  const reactRef = useRef(react);
  reactRef.current = react;

  const show = useCallback(() => {
    setHasAppeared(true);
    setVisible(true);
    setMachineState('INTERACTIVE');
    setMood('wave', 'hi, i am right here ♡');
    lastReactionRef.current = Date.now();
    timersRef.current.push(setTimeout(() => setMachineState('IDLE'), 1900));
  }, [setMood]);

  const hide = useCallback(() => {
    setVisible(false);
    setMessage('');
    setParticles([]);
    setEmote(null);
  }, []);

  // Expose a small bridge for existing scripts and other pages.
  useEffect(() => {
    const api: MascotApi = {
      react,
      setMood: (nextMood, text) => {
        if (MOODS.includes(nextMood)) {
          setMachineState('INTERACTIVE');
          setMood(nextMood, text);
        }
      },
      say,
      show,
      hide,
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

  // The intro button controls when the mascot first appears on this site.
  useEffect(() => {
    const start = document.getElementById('start');
    if (!start) return;
    const onStart = () => {
      timersRef.current.push(setTimeout(show, 720));
    };
    start.addEventListener('click', onStart);
    return () => start.removeEventListener('click', onStart);
  }, [show]);

  // Track the pointer with atan2; spring values add the soft follow-through.
  useEffect(() => {
    if (!visible) return;
    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch' || !mascotRef.current) return;
      const rect = mascotRef.current.getBoundingClientRect();
      const centerX = rect.left + rect.width * 0.5;
      const centerY = rect.top + rect.height * 0.43;
      const dx = event.clientX - centerX;
      const dy = event.clientY - centerY;
      const distance = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx);
      const gaze = Math.min(1, distance / 230);
      rawPupilX.set(Math.cos(angle) * gaze * 4.5);
      rawPupilY.set(Math.sin(angle) * gaze * 3.2);
      rawHeadTilt.set(clamp((dx / Math.max(rect.width, 1)) * 10, -7, 7));

      const now = performance.now();
      const previous = lastPointerRef.current;
      const elapsed = Math.max(1, now - previous.time);
      const speed = Math.hypot(event.clientX - previous.x, event.clientY - previous.y) / elapsed;
      lastPointerRef.current = { x: event.clientX, y: event.clientY, time: now };

      const hovered = event.target instanceof Element
        ? event.target.closest('.gallery-button, .compliment-card, #balloon, #measure, .envelope-button')
        : null;
      if (hovered && hovered !== lastHoverTargetRef.current && Date.now() - lastHoverAtRef.current > 1200) {
        lastHoverTargetRef.current = hovered;
        lastHoverAtRef.current = Date.now();
        if (hovered.classList.contains('gallery-button')) reactRef.current('gallery', { message: 'ooh, look at these little things ♡' });
        else if (hovered.classList.contains('compliment-card')) reactRef.current('shy', { message: 'you are making me blush' });
        else if (hovered.id === 'balloon') reactRef.current('curious', { message: 'are we popping that?' });
        else if (hovered.id === 'measure') reactRef.current('thinking', { message: 'trying to find the right words...' });
        else if (hovered.classList.contains('envelope-button')) reactRef.current('notes', { message: 'a tiny secret note?' });
      } else if (!hovered) {
        lastHoverTargetRef.current = null;
      }

      clearTimer(trackingResetTimerRef.current);
      if (distance < 205) {
        setMachineState('CURIOUS');
        setMoodState('curious');
      } else {
        setMachineState((current) =>
          current === 'INTERACTIVE' || current === 'WANDERING' ? current : 'TRACKING',
        );
        if (mood === 'curious') setMoodState('idle');
        trackingResetTimerRef.current = setTimeout(() => {
          setMachineState((current) => current === 'TRACKING' ? 'IDLE' : current);
        }, 1900);
      }

      if (speed > 1.15) {
        setEyesWide(true);
        rawPointAngle.set(clamp((angle * 180) / Math.PI + 90, -64, 64));
      } else {
        setEyesWide(false);
        rawPointAngle.set(0);
      }
    };

    const onPointerLeave = () => {
      rawPupilX.set(0);
      rawPupilY.set(0);
      rawHeadTilt.set(0);
      rawPointAngle.set(0);
      clearTimer(trackingResetTimerRef.current);
      setEyesWide(false);
      setMachineState((current) =>
        current === 'TRACKING' || current === 'CURIOUS' ? 'IDLE' : current,
      );
      setMoodState((current) => current === 'curious' ? 'idle' : current);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onPointerLeave);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      document.documentElement.removeEventListener('pointerleave', onPointerLeave);
      clearTimer(trackingResetTimerRef.current);
    };
  }, [clearTimer, mood, rawHeadTilt, rawPointAngle, rawPupilX, rawPupilY, visible]);

  // GSAP handles the tiny SVG ear twitches; Framer Motion owns the spring-driven face/body motion.
  useEffect(() => {
    const svgElement = svgRef.current;
    if (!visible || isReducedMotion || !svgElement) return;
    const context = gsap.context(() => {
      const ears = gsap.timeline({ repeat: -1, yoyo: true, defaults: { ease: 'sine.inOut' } });
      ears.to('.ym-ear-left', { rotate: -3, duration: 1.15, transformOrigin: '80% 88%' })
        .to('.ym-ear-right', { rotate: 2, duration: 0.9, transformOrigin: '20% 88%' }, '<0.18');
      gsap.to('.ym-ear-inner', { scale: 1.025, duration: 1.8, repeat: -1, yoyo: true, ease: 'sine.inOut', transformOrigin: 'center' });
    }, svgElement);
    return () => context.revert();
  }, [isReducedMotion, visible]);

  // Random blinking uses irregular intervals instead of a repeating CSS loop.
  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    const blink = () => {
      if (cancelled) return;
      setBlinking(true);
      timersRef.current.push(setTimeout(() => setBlinking(false), 125));
      blinkTimerRef.current = setTimeout(blink, 1900 + Math.random() * 3100);
    };
    blinkTimerRef.current = setTimeout(blink, 1400 + Math.random() * 1800);
    return () => {
      cancelled = true;
      clearTimer(blinkTimerRef.current);
    };
  }, [clearTimer, visible]);

  // Random glances and occasional short walks around the bottom corner.
  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    let glanceTimer: ReturnType<typeof setTimeout>;
    const glance = () => {
      if (cancelled) return;
      if (machineStateRef.current === 'IDLE') {
        rawPupilX.set((Math.random() - 0.5) * 5.5);
        rawPupilY.set((Math.random() - 0.5) * 3.5);
        rawHeadTilt.set((Math.random() - 0.5) * 4);
      }
      glanceTimer = setTimeout(glance, 2800 + Math.random() * 3000);
    };
    const walk = () => {
      if (cancelled || !wandering) return;
      if (machineStateRef.current !== 'IDLE') {
        wanderingTimerRef.current = setTimeout(walk, 8500 + Math.random() * 8500);
        return;
      }
      setMachineState('WANDERING');
      rawWanderX.set((Math.random() > 0.5 ? 1 : -1) * (25 + Math.random() * 42));
      setMoodState('wave');
      wanderingTimerRef.current = setTimeout(() => {
        if (cancelled) return;
        rawWanderX.set(0);
        setMoodState('idle');
        setMachineState('IDLE');
        wanderingTimerRef.current = setTimeout(walk, 14000 + Math.random() * 17000);
      }, 2300);
    };
    glanceTimer = setTimeout(glance, 2200);
    wanderingTimerRef.current = setTimeout(walk, 10000 + Math.random() * 11000);
    return () => {
      cancelled = true;
      clearTimeout(glanceTimer);
      clearTimer(wanderingTimerRef.current);
    };
  }, [clearTimer, rawHeadTilt, rawPupilX, rawPupilY, rawWanderX, visible, wandering]);

  // Scrolling down makes the mascot wave; scrolling up makes it look curious.
  useEffect(() => {
    if (!visible) return;
    let lastScrollY = window.scrollY;
    let lastReacted = 0;
    const onScroll = () => {
      const current = window.scrollY;
      const direction = current > lastScrollY ? 'down' : 'up';
      lastScrollY = current;
      const now = Date.now();
      if (now - lastReacted < 850) return;
      lastReacted = now;
      if (direction === 'down') {
        react('wave', { message: 'look at you go ♡' });
      } else {
        react('curious', { message: 'going back for a look?' });
      }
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
          2: { type: 'shy', message: 'you are making me blush too' },
          3: { type: 'curious', message: 'a little letter... what could it be?' },
          4: { type: 'game', message: 'quick, catch a little sparkle!' },
          5: { type: 'curious', message: 'what is hiding underneath?' },
          6: { type: 'gallery', message: 'tiny sticker appreciation club' },
          7: { type: 'notes', message: 'a little note worth keeping ♡' },
          8: { type: 'thinking', message: 'let me calculate the love...' },
          9: { type: 'shy', message: 'your answer, whenever you are ready ♡' },
          10: { type: 'love', message: 'a little heart, whatever you choose ♡' },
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
  }, [react, visible]);

  // React to meaningful controls elsewhere on the proposal page.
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
      else if (control.classList.contains('compliment-card')) react('shy');
      else if (/hug|embrace/.test(labelText)) react('love');
      else if (/balloon|pop|wish/.test(labelText) || control.id === 'balloon') react('success');
      else if (/catch|collect|heart/.test(labelText) || slideIndex === 4) react('game');
      else if (/music|song|playlist/.test(labelText) || control.id === 'musicBtn') react('music');
      else if (/scratch|reveal/.test(labelText) || slideIndex === 5) react('curious', { message: 'ooh, what is hiding here?' });
      else if (/note|envelope/.test(labelText) || slideIndex === 7) react('notes');
      else if (/measure/.test(labelText) || control.id === 'measure') react('thinking');
      else if (/next|previous|page|replay|continue/.test(labelText)) react('wave');
      else return;
      lastReactionRef.current = now;
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [react, visible]);

  // Occasional floaty emoji; reduced-motion settings disable decorative particles.
  useEffect(() => {
    if (!visible || !emotes || isReducedMotion) return;
    let cancelled = false;
    const schedule = () => {
      const timer = setTimeout(() => {
        if (cancelled) return;
        if (!document.hidden) {
          setEmote({ id: Date.now(), symbol: pick(['❤️', '✨', '😊', '🎀', '♡']) });
          timersRef.current.push(setTimeout(() => setEmote(null), 1900));
        }
        schedule();
      }, 9500 + Math.random() * 11000);
      timersRef.current.push(timer);
    };
    schedule();
    return () => { cancelled = true; };
  }, [emotes, isReducedMotion, visible]);

  useEffect(() => () => {
    timersRef.current.forEach(clearTimeout);
    clearTimer(speechTimerRef.current);
    clearTimer(blinkTimerRef.current);
    clearTimer(wanderingTimerRef.current);
    clearTimer(trackingResetTimerRef.current);
  }, [clearTimer]);

  const handleTap = useCallback(() => {
    react('tap');
    setEyesWide(true);
    rawHeadTilt.set(0);
    timersRef.current.push(setTimeout(() => setEyesWide(false), 850));
  }, [rawHeadTilt, react]);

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
      drag={!isReducedMotion}
      dragMomentum={false}
      dragElastic={0.24}
      dragConstraints={{ left: -150, right: 12, top: -150, bottom: 12 }}
      onDragStart={() => setDragging(true)}
      onDragEnd={() => setDragging(false)}
      whileDrag={{ scale: 1.045, cursor: 'grabbing' }}
      style={{ x: dragX, y: dragY }}
    >
      <motion.div
        className="ym-mascot-inner"
        style={{ x: wanderX }}
        animate={{ scale: dragging ? 1.035 : 1 }}
        transition={{ type: 'spring', stiffness: 190, damping: 18 }}
      >
        <AnimatePresence>
          {message && (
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
          )}
        </AnimatePresence>

        <button
          type="button"
          className="ym-mascot-button"
          aria-label={label + '. Tap for a little reaction, or drag to move.'}
          onClick={handleTap}
        >
          <motion.svg
            ref={svgRef}
            className="ym-mascot-svg"
            viewBox="0 0 220 230"
            xmlns="http://www.w3.org/2000/svg"
            role="img"
            aria-hidden="true"
            animate={mood === 'celebrate' ? { y: [0, -10, 0], rotate: [0, -3, 3, 0] } : { y: [0, -2, 0] }}
            transition={mood === 'celebrate'
              ? { duration: 0.58, repeat: Infinity, ease: 'easeInOut' }
              : { duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
          >
            <defs>
              <linearGradient id={bodyGradientId} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#fff" />
                <stop offset="1" stopColor="#fff7f5" />
              </linearGradient>
            </defs>

            <ellipse cx="111" cy="216" rx="48" ry="7" fill="#4b2d2d" opacity=".09" />

            <motion.g
              id={id + '-body'}
              animate={{ scaleY: mood === 'love' ? [1, 1.025, 1] : [1, 1.012, 1] }}
              transition={{ duration: mood === 'love' ? 1.1 : 3, repeat: Infinity, ease: 'easeInOut' }}
              style={{ transformBox: 'fill-box', transformOrigin: 'center bottom' }}
            >
              <path d="M77 129c-13 7-22 23-22 43 0 23 13 34 31 34h49c21 0 34-13 34-34 0-20-10-36-25-44" fill={'url(#' + bodyGradientId + ')'} stroke="#402626" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M82 187c-10 9-11 20-5 26 7 7 21 5 31 3 8-2 12-7 12-15" fill="#fffdfb" stroke="#402626" strokeWidth="7" strokeLinecap="round" />
              <path d="M124 201c4 12 17 17 29 14 11-3 16-13 12-23" fill="#fffdfb" stroke="#402626" strokeWidth="7" strokeLinecap="round" />
            </motion.g>

            <motion.g
              id={id + '-head'}
              style={{ rotate: headTilt, transformBox: 'fill-box', transformOrigin: 'center center' }}
              animate={{ y: mood === 'curious' ? -2 : 0, scale: mood === 'love' ? 1.015 : 1 }}
              transition={{ type: 'spring', stiffness: 170, damping: 16, mass: 0.55 }}
            >
              <g className="ym-ear-left ym-ear-inner" id={id + '-ear-left'}>
                <path d="M60 62C43 54 42 34 55 22c12-11 31-5 36 12" fill="#fffdfb" stroke="#402626" strokeWidth="7" strokeLinejoin="round" />
                <path d="M66 48c-8-5-8-14-2-18 6-4 13 0 15 8" fill="#f5b9c5" />
              </g>
              <g className="ym-ear-right ym-ear-inner" id={id + '-ear-right'}>
                <path d="M150 36c10-15 31-17 43-4 12 13 8 34-7 43" fill="#fffdfb" stroke="#402626" strokeWidth="7" strokeLinejoin="round" />
                <path d="M166 42c7-6 16-4 19 3 3 7-2 13-9 15" fill="#f5b9c5" />
              </g>

              {variant === 'sweetheart' && (
                <g id={id + '-bow'}>
                  <path d="M57 28c-17-15-25 6-8 12 9 3 16-3 16-3s9 9 17 4c16-10-2-25-17-10Z" fill="#f39aad" stroke="#d85f7b" strokeWidth="3.5" />
                  <circle cx="66" cy="35" r="5" fill="#fff0f3" stroke="#d85f7b" strokeWidth="2" />
                </g>
              )}
              {variant === 'sleepyhead' && (
                <g id={id + '-cap'}>
                  <path d="M62 34Q103-7 153 32l-7 13Q102 25 67 48Z" fill="#eaddeb" stroke="#49343f" strokeWidth="4.5" strokeLinejoin="round" />
                  <circle cx="150" cy="29" r="8" fill="#f39aad" stroke="#49343f" strokeWidth="3" />
                </g>
              )}

              <path d="M54 83c0-31 23-54 57-57 36-3 64 19 68 51 5 36-17 68-56 72-40 4-69-22-69-66Z" fill={'url(#' + bodyGradientId + ')'} stroke="#402626" strokeWidth="7" strokeLinejoin="round" />

              <motion.ellipse id={id + '-cheek-left'} cx="71" cy="108" rx="13" ry="8" fill="#f5a9bb" animate={{ opacity: mood === 'shy' || mood === 'love' ? 0.98 : 0.72, scale: mood === 'shy' ? 1.18 : 1 }} />
              <motion.ellipse id={id + '-cheek-right'} cx="151" cy="108" rx="13" ry="8" fill="#f5a9bb" animate={{ opacity: mood === 'shy' || mood === 'love' ? 0.98 : 0.72, scale: mood === 'shy' ? 1.18 : 1 }} />

              <g id={id + '-eyes'}>
                <motion.g
                  id={id + '-eyes-open'}
                  animate={{ opacity: blinking || mood === 'sleepy' ? 0 : 1, scaleY: blinking ? 0.08 : eyesWide ? 1.18 : 1 }}
                  transition={{ duration: 0.12 }}
                  style={{ transformBox: 'fill-box', transformOrigin: 'center center' }}
                >
                  <motion.ellipse id={id + '-pupil-left'} cx="84" cy="83" rx={eyesWide ? 5.3 : 4.2} ry={eyesWide ? 8 : 6.7} fill="#382322" style={{ x: pupilX, y: pupilY }} />
                  <motion.ellipse id={id + '-pupil-right'} cx="132" cy="83" rx={eyesWide ? 5.3 : 4.2} ry={eyesWide ? 8 : 6.7} fill="#382322" style={{ x: pupilX, y: pupilY }} />
                  <circle cx="85.5" cy="80.5" r="1.5" fill="#fff" />
                  <circle cx="133.5" cy="80.5" r="1.5" fill="#fff" />
                </motion.g>
                <g id={id + '-eyes-closed'} opacity={blinking || mood === 'sleepy' ? 1 : 0}>
                  <path d="M75 86q9-11 18 0" fill="none" stroke="#402626" strokeWidth="5.5" strokeLinecap="round" />
                  <path d="M123 86q9-11 18 0" fill="none" stroke="#402626" strokeWidth="5.5" strokeLinecap="round" />
                </g>
              </g>

              <g id={id + '-mouth'}>
                {mood === 'curious' || eyesWide ? (
                  <ellipse cx="111" cy="98" rx="6" ry="8" fill="#9e5369" stroke="#402626" strokeWidth="3.5" />
                ) : ['happy', 'love', 'wave', 'celebrate'].includes(mood) ? (
                  <path d="M101 92q10 14 21 0" fill="#f28da3" stroke="#402626" strokeWidth="4" strokeLinecap="round" />
                ) : (
                  <path d="M103 91q6 5 12 0m-6 2v5m0 0q-5 6-10 1m10-1q5 6 10 1" fill="none" stroke="#402626" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round" />
                )}
              </g>
            </motion.g>

            <motion.g
              id={id + '-left-arm'}
              animate={{ rotate: mood === 'love' ? -28 : mood === 'wave' ? -12 : 0 }}
              transition={{ type: 'spring', stiffness: 150, damping: 15 }}
              style={{ transformBox: 'fill-box', transformOrigin: '78% 22%' }}
            >
              <path d="M74 133c-19 6-27 20-24 33 2 10 11 14 20 10 7-3 11-11 12-19" fill="#fffdfb" stroke="#402626" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />
            </motion.g>
            <motion.g
              id={id + '-right-arm'}
              animate={{ rotate: mood === 'wave' ? [-8, 9, -8] : mood === 'love' ? 25 : mood === 'shy' ? -35 : 0 }}
              transition={mood === 'wave'
                ? { duration: 0.55, repeat: Infinity, ease: 'easeInOut' }
                : { type: 'spring', stiffness: 160, damping: 15 }}
              style={{ transformBox: 'fill-box', transformOrigin: '24% 20%' }}
            >
              <path d="M147 132c18 5 25 18 23 31-2 11-11 15-20 11-7-3-10-10-10-18" fill="#fffdfb" stroke="#402626" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />
            </motion.g>

            <motion.g
              id={id + '-pointing-paw'}
              style={{ rotate: pointAngle, transformBox: 'fill-box', transformOrigin: '50% 85%' }}
              animate={{ opacity: eyesWide ? 1 : 0 }}
              transition={{ duration: 0.18 }}
            >
              <path d="M149 135c13-18 25-21 34-16 8 5 6 16-3 20l-19 9" fill="#fffdfb" stroke="#402626" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
            </motion.g>

            <motion.g
              id={id + '-hug-heart'}
              animate={{ opacity: mood === 'love' ? 1 : 0, scale: mood === 'love' ? 1 : 0.65, y: mood === 'love' ? 0 : 9 }}
              transition={{ type: 'spring', stiffness: 190, damping: 15 }}
              style={{ transformBox: 'fill-box', transformOrigin: 'center center' }}
            >
              <path d="M111 177c-8-7-36-22-36-43 0-15 19-23 36-5 17-18 36-10 36 5 0 21-28 36-36 43Z" fill="#f39aad" stroke="#d85f7b" strokeWidth="5" strokeLinejoin="round" />
              <ellipse cx="132" cy="139" rx="6" ry="3.5" transform="rotate(35 132 139)" fill="#fff" />
            </motion.g>

            <motion.path
              id={id + '-floating-heart'}
              d="M183 39c-5-7-17-4-17 5 0 9 17 18 17 18s17-9 17-18c0-9-12-12-17-5Z"
              fill="#f39aad"
              stroke="#d85f7b"
              strokeWidth="3.5"
              animate={{ opacity: mood === 'love' || mood === 'happy' || mood === 'celebrate' ? 1 : 0.25, y: [0, -4, 0] }}
              transition={{ opacity: { duration: 0.2 }, y: { duration: 2.6, repeat: Infinity, ease: 'easeInOut' } }}
            />
          </motion.svg>
        </button>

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
          {emote && (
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
          )}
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
