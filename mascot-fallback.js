import { mountAvatar } from 'open-bot-avatar/dom';
import { fluffy } from 'open-bot-avatar/materials/fluffy';
import { renderAvatarSvg } from 'open-bot-avatar';
import { getMascotSkin } from './mascot-react/bot-avatars.ts';

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));

(async () => {
  const mount = document.getElementById('yamini-mascot-root');
  if (!mount) return;

  // React gets two paint frames to mount first. The fallback only appears if that mount failed.
  await frame();
  await frame();
  if (mount.querySelector('.ym-mascot-fixed')) return;

  const settings = window.__PROPOSAL_MASCOT__ || {};
  const skin = getMascotSkin(settings.variant || 'classic');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.createElement('div');
  root.className = 'ym-static-mascot';
  root.dataset.placement = settings.placement === 'left' ? 'left' : 'right';
  root.dataset.shape = skin.shape;
  root.dataset.animation = settings.animation === 'still' ? 'still' : settings.animation === 'calm' ? 'calm' : 'lively';
  root.dataset.mood = 'idle';
  root.dataset.state = 'IDLE';

  const bubble = document.createElement('div');
  bubble.className = 'ym-static-mascot__bubble';
  bubble.setAttribute('role', 'status');
  bubble.setAttribute('aria-live', 'polite');

  const inner = document.createElement('div');
  inner.className = 'ym-static-mascot__inner';

  const moodEmote = document.createElement('span');
  moodEmote.className = 'ym-static-mascot__emote';
  moodEmote.setAttribute('aria-hidden', 'true');
  moodEmote.hidden = true;

  const characterMotion = document.createElement('span');
  characterMotion.className = 'ym-static-mascot__character-motion';

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'ym-static-mascot__button';
  button.setAttribute('aria-label', 'Tap the little mascot for a reaction');

  const avatarHost = document.createElement('div');
  avatarHost.className = 'ym-static-mascot__avatar';
  avatarHost.setAttribute('aria-hidden', 'true');
  button.appendChild(avatarHost);

  const hideButton = document.createElement('button');
  hideButton.type = 'button';
  hideButton.className = 'ym-static-mascot__hide';
  hideButton.textContent = '×';
  hideButton.setAttribute('aria-label', 'Hide mascot');

  inner.appendChild(bubble);
  inner.appendChild(moodEmote);
  characterMotion.appendChild(button);
  inner.appendChild(characterMotion);
  inner.appendChild(hideButton);
  root.appendChild(inner);
  mount.appendChild(root);

  let avatar = null;
  try {
    avatar = mountAvatar(avatarHost, {
      definition: skin.definition,
      color: skin.color,
      eyeColor: skin.eyeColor,
      depth: 8,
      material: fluffy,
      followPointer: !reducedMotion && settings.animation !== 'still',
      reducedMotion: 'system',
      still: settings.animation === 'still',
      state: 'idle',
      mood: 'neutral',
      label: ''
    });
  } catch (error) {
    console.warn('Could not mount the animated mascot; showing a still avatar.', error);
    avatarHost.innerHTML = renderAvatarSvg(skin.definition, {
      size: 220,
      color: skin.color,
      eyeColor: skin.eyeColor,
      depth: 8,
      reducedMotion: true
    });
  }

  const messages = {
    hello: ['oh, hi there ♡', 'i was waiting for you', 'there you are'],
    tap: ['boop!', 'you found me', 'one tiny hug for you'],
    love: ['sending a little love ♡', 'all these hearts are yours'],
    success: ['you did it!!', 'that deserves a tiny celebration'],
    thinking: ['hmm, let me think', 'one tiny thought...'],
    sleepy: ['cozy mode activated', 'just resting for a moment'],
    wave: ['this way!', 'one page at a time ♡'],
    curious: ['what are we looking at?', 'hmm... interesting'],
    shy: ['oh stop, you are making me blush'],
    cute: ['that was adorable', 'hehe, cute'],
    laugh: ['hehehehe', 'tiny giggle attack', 'that made my day'],
    cry: ['a tiny tear, then a tiny hug', 'sending a gentle little hug'],
    blush: ['oh stop, you are making me blush', 'a little flustered now 🌷'],
    surprise: ['oh!', 'did not see that coming ✦'],
    dance: ['tiny dance break!', 'this song has a good feeling'],
    gallery: ['which one is your favourite?', 'tiny sticker appreciation club'],
    game: ['quick, catch a little sparkle!', 'you are getting good at this']
  };
  const moodFor = {
    hello: 'wave', tap: 'love', love: 'love', success: 'celebrate',
    thinking: 'thinking', sleepy: 'sleepy', wave: 'wave', curious: 'curious',
    shy: 'blushing', blush: 'blushing', blushing: 'blushing', notes: 'blushing', gallery: 'curious',
    game: 'laughing', laugh: 'laughing', laughing: 'laughing', cry: 'crying', crying: 'crying',
    surprise: 'surprised', surprised: 'surprised', dance: 'dancing', dancing: 'dancing',
    music: 'dancing', cute: 'happy'
  };
  const moodSymbols = {
    wave: '👋', love: '💗', celebrate: '✨', thinking: '💭',
    sleepy: 'Zzz', curious: '？', blushing: '🌷', laughing: '😂',
    crying: '💧', surprised: '✦', dancing: '♫', happy: '☺'
  };

  let bubbleTimer = 0;
  let moodTimer = 0;
  let visible = true;

  const choose = (items) => items[Math.floor(Math.random() * items.length)];
  const say = (text) => {
    bubble.textContent = String(text || '').slice(0, 120);
    bubble.classList.add('is-open');
    clearTimeout(bubbleTimer);
    bubbleTimer = window.setTimeout(() => bubble.classList.remove('is-open'), 3500);
  };
  const setMood = (mood, text) => {
    root.dataset.mood = mood;
    root.dataset.state = mood === 'idle' ? 'IDLE' : 'INTERACTIVE';
    moodEmote.textContent = moodSymbols[mood] || '';
    moodEmote.hidden = !moodEmote.textContent;
    avatar?.update({ state: 'idle', mood: 'neutral' });
    if (text) say(text);
  };
  const react = (kind, options = {}) => {
    const preset = messages[kind] || messages.tap;
    const mood = options.mood || moodFor[kind] || 'love';
    setMood(mood, options.message || choose(preset));
    clearTimeout(moodTimer);
    moodTimer = window.setTimeout(() => setMood('idle'), 3200);
  };
  const show = () => { visible = true; root.hidden = false; launcher.hidden = true; react('hello'); };
  const hide = () => { visible = false; root.hidden = true; launcher.hidden = false; bubble.classList.remove('is-open'); };

  const launcher = document.createElement('button');
  launcher.type = 'button';
  launcher.className = 'ym-static-mascot__reopen';
  launcher.textContent = '♡';
  launcher.setAttribute('aria-label', 'Show the mascot again');
  launcher.hidden = true;
  mount.appendChild(launcher);

  button.addEventListener('click', () => react('tap'));
  hideButton.addEventListener('click', hide);
  launcher.addEventListener('click', show);

  const api = { react, setMood, say, show, hide };
  window.YaminiMascot = api;
  const onCustom = (event) => {
    const detail = event.detail || {};
    if (detail.type) react(detail.type, detail);
    else if (detail.mood) setMood(detail.mood, detail.message);
  };
  window.addEventListener('yamini-mascot:react', onCustom);

  const start = document.getElementById('start');
  start?.addEventListener('click', () => window.setTimeout(show, 700), { once: true });

  let lastActionAt = 0;
  const onAction = (event) => {
    const target = event.target instanceof Element ? event.target.closest('button, a, [role="button"]') : null;
    if (!target || root.contains(target) || Date.now() - lastActionAt < 950) return;
    lastActionAt = Date.now();
    const text = ((target.getAttribute('aria-label') || '') + ' ' + (target.textContent || '')).toLowerCase();
    if (target.id === 'proposalYes' || /hug|embrace/.test(text)) react('love');
    else if (target.id === 'proposalMaybe') react('thinking');
    else if (target.id === 'proposalNo') react('wave'); // Never guilt the recipient for declining.
    else if (target.classList.contains('compliment-card')) react('blush');
    else if (target.classList.contains('gallery-button')) react('gallery');
    else if (target.id === 'balloon') react('surprise');
    else if (/catch|collect|heart/.test(text) || target.closest('#game')) react('laugh');
    else if (/music|song|playlist/.test(text)) react('dance');
    else if (/scratch|reveal/.test(text)) react('curious');
    else if (/note|envelope/.test(text)) react('blush');
    else if (/next|previous|continue/.test(text)) react('wave');
  };
  document.addEventListener('click', onAction);
})();
