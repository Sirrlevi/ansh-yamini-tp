(() => {
  'use strict';

  const mount = document.getElementById('yamini-mascot-root');
  if (!mount) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const random = (items) => items[Math.floor(Math.random() * items.length)];
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  let root = null;
  let launcher = null;
  let observer = null;
  let startTimer = 0;
  let timer = 0; // was undeclared: threw a ReferenceError on every story scroll / pointer move
  let bubbleTimer = 0;
  let moodTimer = 0;
  let blinkTimer = 0;
  let wanderTimer = 0;
  let emoteTimer = 0;
  let glanceTimer = 0;
  let destroyed = false;
  let visible = true;
  let slideIndex = 0;
  let lastSlideReaction = 0;
  let lastActionAt = 0;
  let lastHoverTarget = null;
  let lastPointer = { x: 0, y: 0, time: 0 };
  let drag = null;
  let rafId = 0;
  let lastFrame = 0;
  let idleSince = Date.now();

  const state = {
    machine: 'IDLE',
    mood: 'idle',
    cursorX: 0,
    cursorY: 0,
    cursorActive: false,
    eyesWide: false,
    targetEyeX: 0,
    targetEyeY: 0,
    targetHead: 0,
    targetLeanX: 0,
    targetLeanY: 0,
    targetPaw: 0,
    targetWalk: 0,
    dragX: 0,
    dragY: 0,
    eyeX: 0,
    eyeY: 0,
    head: 0,
    leanX: 0,
    leanY: 0,
    paw: 0,
    walk: 0,
    eyeVX: 0,
    eyeVY: 0,
    headV: 0,
    leanVX: 0,
    leanVY: 0,
    pawV: 0,
    walkV: 0
  };

  const copy = {
    hello: ['oh, hi there ♡', 'i was waiting for you', 'there you are!', 'come a little closer'],
    tap: ['boop!', 'you found me', 'hehe, again!', 'one little hug for you'],
    love: ['sending the biggest tiny hug', 'all these hearts are yours', 'you deserve a little extra love'],
    success: ['you did it!!', 'that deserves a tiny celebration', 'look at you go ✨'],
    curious: ['hmm? what is that?', 'i am looking...', 'what are we doing here?', 'wait, show me'],
    shy: ['oh stop, you are making me blush', 'hehe... shy now', 'well, thank you ♡'],
    sleepy: ['tiny recharge break?', 'just resting my little paws', 'cozy mode activated'],
    thinking: ['hmm, let me think', 'one tiny thought...', 'i have a feeling about this'],
    wave: ['this way!', 'one page at a time ♡', 'i am coming along'],
    gallery: ['these are ridiculously cute', 'which one is your favourite?', 'tiny sticker appreciation club'],
    notes: ['that one is worth keeping', 'a little note for later ♡', 'i like this part'],
    game: ['quick, catch it!', 'you are getting good at this', 'another one!'],
    music: ['oh, this song', 'little soundtrack moment ♡', 'i approve of this one']
  };

  const spring = (value, velocity, target, stiffness, damping, dt) => {
    const acceleration = (target - value) * stiffness - velocity * damping;
    velocity += acceleration * dt;
    value += velocity * dt;
    return [value, velocity];
  };

  const setState = (machine, mood) => {
    if (machine) state.machine = machine;
    if (mood) state.mood = mood;
    if (!root) return;
    root.dataset.state = state.machine;
    root.dataset.mood = state.mood;
    root.classList.toggle('is-walking', state.machine === 'WANDERING');
    root.classList.toggle('is-leaning', state.machine === 'CURIOUS');
    root.classList.toggle('is-blushing', state.mood === 'love' || state.mood === 'shy');
    root.classList.toggle('is-pointing', state.eyesWide);
  };

  const say = (message) => {
    if (!root || !message) return;
    const bubble = root.querySelector('.ym-static-mascot__bubble');
    bubble.textContent = String(message).slice(0, 130);
    bubble.classList.add('is-open');
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => bubble.classList.remove('is-open'), 3300);
  };

  const createHearts = (count = 8) => {
    if (!root || reduceMotion) return;
    const symbols = ['♡', '♥', '🩷', '✦'];
    for (let i = 0; i < Math.min(count, 14); i += 1) {
      const particle = document.createElement('span');
      particle.className = 'ym-static-mascot__heart';
      particle.textContent = random(symbols);
      particle.style.left = (25 + Math.random() * 50) + '%';
      particle.style.setProperty('--dx', (Math.random() * 110 - 55) + 'px');
      particle.style.setProperty('--rot', (Math.random() * 44 - 22) + 'deg');
      particle.style.animationDelay = (Math.random() * 160) + 'ms';
      root.appendChild(particle);
      setTimeout(() => particle.remove(), 1650);
    }
  };

  const floatEmote = (symbol) => {
    if (!root || reduceMotion) return;
    const item = document.createElement('span');
    item.className = 'ym-static-mascot__emote';
    item.textContent = symbol || random(['❤️', '✨', '😊', '🎀', '♡']);
    root.appendChild(item);
    setTimeout(() => item.remove(), 1850);
  };

  const react = (type, options = {}) => {
    if (!root || !visible) return;
    const kind = type === 'tap' ? 'tap' : (copy[type] ? type : 'cute');
    const mood = options.mood || ({
      hello: 'wave', tap: 'love', love: 'love', success: 'celebrate',
      curious: 'curious', shy: 'shy', sleepy: 'sleepy', thinking: 'thinking',
      wave: 'wave', gallery: 'happy', notes: 'love', game: 'celebrate',
      music: 'happy'
    }[kind] || 'happy');
    setState('INTERACTIVE', mood);
    say(options.message || random(copy[kind] || copy.tap));
    if (['tap', 'love', 'success', 'gallery', 'game'].includes(kind) || mood === 'love' || mood === 'celebrate') {
      createHearts(kind === 'tap' ? 7 : 10);
    }
    if (kind === 'success' || kind === 'tap') floatEmote(kind === 'success' ? '✨' : '❤️');
    lastActionAt = Date.now();
    clearTimeout(moodTimer);
    moodTimer = setTimeout(() => {
      if (!root || !visible) return;
      setState('IDLE', 'idle');
      idleSince = Date.now();
      scheduleWander();
    }, 2800);
  };

  const show = () => {
    visible = true;
    if (root) root.hidden = false;
    if (launcher) launcher.hidden = true;
    react('hello');
    startBlinking();
    scheduleWander();
    scheduleEmotes();
    scheduleGlances();
    startAnimation();
  };

  const hide = () => {
    visible = false;
    if (root) root.hidden = true;
    if (launcher) launcher.hidden = false;
    clearTimeout(wanderTimer);
    clearTimeout(blinkTimer);
  };

  const api = {
    react,
    setMood: (mood, message) => {
      if (['idle', 'happy', 'love', 'curious', 'sleepy', 'wave', 'shy', 'thinking', 'celebrate'].includes(mood)) {
        setState('INTERACTIVE', mood);
        if (message) say(message);
      }
    },
    say,
    show,
    hide
  };

  const markup = [
    '<div class="ym-static-mascot__bubble" role="status" aria-live="polite"></div>',
    '<button class="ym-static-mascot__hide" type="button" aria-label="Hide mascot" title="Hide mascot">×</button>',
    '<div class="ym-static-mascot__bear">',
    ' <button class="ym-static-mascot__tap" type="button" aria-label="Interact with the little bear">',
    '  <svg class="ym-static-mascot__svg" viewBox="0 0 220 230" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">',
    '   <ellipse cx="111" cy="216" rx="48" ry="7" fill="#4b2d2d" opacity=".1"/>',
    '   <g class="ym-static-mascot__body">',
    '    <path d="M77 129c-13 7-22 23-22 43 0 23 13 34 31 34h49c21 0 34-13 34-34 0-20-10-36-25-44" fill="#fffdfb" stroke="#402626" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>',
    '    <path d="M82 187c-10 9-11 20-5 26 7 7 21 5 31 3 8-2 12-7 12-15" fill="#fffdfb" stroke="#402626" stroke-width="7" stroke-linecap="round"/>',
    '    <path d="M124 201c4 12 17 17 29 14 11-3 16-13 12-23" fill="#fffdfb" stroke="#402626" stroke-width="7" stroke-linecap="round"/>',
    '   </g>',
    '   <g class="ym-static-mascot__head">',
    '    <g class="ym-static-mascot__ear-left"><path d="M60 62C43 54 42 34 55 22c12-11 31-5 36 12" fill="#fffdfb" stroke="#402626" stroke-width="7"/><path d="M66 48c-8-5-8-14-2-18 6-4 13 0 15 8" fill="#f5b9c5"/></g>',
    '    <g class="ym-static-mascot__ear-right"><path d="M150 36c10-15 31-17 43-4 12 13 8 34-7 43" fill="#fffdfb" stroke="#402626" stroke-width="7"/><path d="M166 42c7-6 16-4 19 3 3 7-2 13-9 15" fill="#f5b9c5"/></g>',
    '    <path d="M54 83c0-31 23-54 57-57 36-3 64 19 68 51 5 36-17 68-56 72-40 4-69-22-69-66Z" fill="#fffdfb" stroke="#402626" stroke-width="7" stroke-linejoin="round"/>',
    '    <g class="ym-static-mascot__cheeks"><ellipse cx="71" cy="108" rx="13" ry="8" fill="#f5a9bb" opacity=".8"/><ellipse cx="151" cy="108" rx="13" ry="8" fill="#f5a9bb" opacity=".8"/></g>',
    '    <g class="ym-static-mascot__eyes-open"><g class="ym-static-mascot__pupils"><ellipse cx="84" cy="83" rx="4.3" ry="6.7" fill="#382322"/><ellipse cx="132" cy="83" rx="4.3" ry="6.7" fill="#382322"/><circle cx="85.5" cy="80.5" r="1.5" fill="#fff"/><circle cx="133.5" cy="80.5" r="1.5" fill="#fff"/></g></g>',
    '    <g class="ym-static-mascot__eyes-closed" opacity="0" fill="none" stroke="#402626" stroke-width="5.5" stroke-linecap="round"><path d="M75 86q9-11 18 0"/><path d="M123 86q9-11 18 0"/></g>',
    '    <g class="ym-static-mascot__mouth"><path class="ym-mouth-neutral" d="M103 91q6 5 12 0m-6 2v5m0 0q-5 6-10 1m10-1q5 6 10 1" fill="none" stroke="#402626" stroke-width="3.8" stroke-linecap="round"/><path class="ym-mouth-smile" d="M101 92q10 14 21 0" fill="#f28da3" stroke="#402626" stroke-width="4" stroke-linecap="round"/><ellipse class="ym-mouth-o" cx="111" cy="98" rx="6" ry="8" fill="#9e5369" stroke="#402626" stroke-width="3.5"/></g>',
    '   </g>',
    '   <g class="ym-static-mascot__left-arm"><path d="M74 133c-19 6-27 20-24 33 2 10 11 14 20 10 7-3 11-11 12-19" fill="#fffdfb" stroke="#402626" stroke-width="6.5" stroke-linecap="round"/></g>',
    '   <g class="ym-static-mascot__right-arm"><path d="M147 132c18 5 25 18 23 31-2 11-11 15-20 11-7-3-10-10-10-18" fill="#fffdfb" stroke="#402626" stroke-width="6.5" stroke-linecap="round"/></g>',
    '   <g class="ym-static-mascot__point-paw" opacity="0"><path d="M149 135c13-18 25-21 34-16 8 5 6 16-3 20l-19 9" fill="#fffdfb" stroke="#402626" stroke-width="6" stroke-linecap="round"/></g>',
    '   <g class="ym-static-mascot__hug-heart" opacity="0"><path d="M111 177c-8-7-36-22-36-43 0-15 19-23 36-5 17-18 36-10 36 5 0 21-28 36-36 43Z" fill="#f39aad" stroke="#d85f7b" stroke-width="5"/></g>',
    '   <path class="ym-static-mascot__floating-heart" d="M183 39c-5-7-17-4-17 5 0 9 17 18 17 18s17-9 17-18c0-9-12-12-17-5Z" fill="#f39aad" stroke="#d85f7b" stroke-width="3.5"/>',
    '  </svg>',
    ' </button>',
    ' <span class="ym-static-mascot__hint">tap me ♡</span>',
    '</div>'
  ].join('');

  const buildFallback = () => {
    if (destroyed || root || mount.querySelector('.ym-mascot-fixed')) return;
    root = document.createElement('div');
    root.className = 'ym-static-mascot';
    root.setAttribute('aria-label', 'Interactive little bear mascot');
    root.dataset.state = 'IDLE';
    root.dataset.mood = 'idle';
    root.innerHTML = markup;
    mount.appendChild(root);

    launcher = document.createElement('button');
    launcher.className = 'ym-static-mascot__reopen';
    launcher.type = 'button';
    launcher.textContent = '♡';
    launcher.setAttribute('aria-label', 'Show the little bear mascot again');
    launcher.hidden = true;
    launcher.addEventListener('click', show);
    document.body.appendChild(launcher);

    root.querySelector('.ym-static-mascot__tap').addEventListener('pointerdown', onBearPointerDown);
    root.querySelector('.ym-static-mascot__tap').addEventListener('pointermove', onBearPointerMove);
    root.querySelector('.ym-static-mascot__tap').addEventListener('pointerup', onBearPointerUp);
    root.querySelector('.ym-static-mascot__tap').addEventListener('pointercancel', onBearPointerUp);
    root.querySelector('.ym-static-mascot__hide').addEventListener('click', hide);
    say('hi, i am right here ♡');
    startBlinking();
    scheduleWander();
    scheduleEmotes();
    startAnimation();
  };

  const onBearPointerDown = (event) => {
    if (event.target.closest('.ym-static-mascot__hide')) return;
    drag = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: state.dragX,
      originY: state.dragY,
      moved: false
    };
    if (event.currentTarget.setPointerCapture) {
      try { event.currentTarget.setPointerCapture(event.pointerId); } catch (_) {}
    }
  };

  const onBearPointerMove = (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) < 7) return;
    drag.moved = true;
    state.dragX = clamp(drag.originX + dx, -window.innerWidth + 110, window.innerWidth - 110);
    state.dragY = clamp(drag.originY + dy, -window.innerHeight + 120, window.innerHeight - 120);
    root.classList.add('is-dragging');
    setState('WANDERING', 'happy');
  };

  const onBearPointerUp = (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    const wasDrag = drag.moved;
    drag = null;
    if (!root) return;
    root.classList.remove('is-dragging');
    if (wasDrag) {
      setState('IDLE', 'happy');
      say('wheee, new spot ♡');
      scheduleWander();
      return;
    }
    react('tap');
    root.classList.remove('is-booped');
    void root.offsetWidth;
    root.classList.add('is-booped');
    const heart = root.querySelector('.ym-static-mascot__hug-heart');
    heart.style.opacity = '1';
    setTimeout(() => { if (heart) heart.style.opacity = '0'; }, 1550);
  };

  const animate = (time) => {
    if (!root || !visible || destroyed) {
      rafId = 0;
      return;
    }
    const dt = Math.min(0.032, Math.max(0.001, (time - (lastFrame || time)) / 1000));
    lastFrame = time;

    [state.eyeX, state.eyeVX] = spring(state.eyeX, state.eyeVX, state.targetEyeX, 110, 17, dt);
    [state.eyeY, state.eyeVY] = spring(state.eyeY, state.eyeVY, state.targetEyeY, 110, 17, dt);
    [state.head, state.headV] = spring(state.head, state.headV, state.targetHead, 75, 16, dt);
    [state.leanX, state.leanVX] = spring(state.leanX, state.leanVX, state.targetLeanX, 65, 15, dt);
    [state.leanY, state.leanVY] = spring(state.leanY, state.leanVY, state.targetLeanY, 65, 15, dt);
    [state.paw, state.pawV] = spring(state.paw, state.pawV, state.targetPaw, 100, 15, dt);
    [state.walk, state.walkV] = spring(state.walk, state.walkV, state.targetWalk, 38, 11, dt);

    const pupils = root.querySelector('.ym-static-mascot__pupils');
    const head = root.querySelector('.ym-static-mascot__head');
    const pointPaw = root.querySelector('.ym-static-mascot__point-paw');
    if (pupils) pupils.setAttribute('transform', 'translate(' + state.eyeX.toFixed(2) + ' ' + state.eyeY.toFixed(2) + ')');
    if (head) head.setAttribute('transform', 'translate(' + state.leanX.toFixed(2) + ' ' + state.leanY.toFixed(2) + ') rotate(' + state.head.toFixed(2) + ' 110 92)');
    if (pointPaw) {
      pointPaw.style.opacity = state.eyesWide ? '1' : '0';
      pointPaw.setAttribute('transform', 'rotate(' + state.paw.toFixed(1) + ' 154 143)');
    }
    root.style.setProperty('--ym-walk-x', state.walk.toFixed(1) + 'px');
    root.style.setProperty('--ym-drag-x', state.dragX.toFixed(1) + 'px');
    root.style.setProperty('--ym-drag-y', state.dragY.toFixed(1) + 'px');

    rafId = requestAnimationFrame(animate);
  };

  const startAnimation = () => {
    if (rafId || !root || !visible || reduceMotion) return;
    lastFrame = 0;
    rafId = requestAnimationFrame(animate);
  };

  const startBlinking = () => {
    clearTimeout(blinkTimer);
    const blink = () => {
      if (!root || !visible) return;
      const open = root.querySelector('.ym-static-mascot__eyes-open');
      const closed = root.querySelector('.ym-static-mascot__eyes-closed');
      if (open) open.style.opacity = '0';
      if (closed) closed.style.opacity = '1';
      setTimeout(() => {
        if (open) open.style.opacity = '1';
        if (closed) closed.style.opacity = '0';
      }, 135);
      if (Math.random() < 0.16) {
        setTimeout(() => {
          if (open) open.style.opacity = '0';
          if (closed) closed.style.opacity = '1';
          setTimeout(() => {
            if (open) open.style.opacity = '1';
            if (closed) closed.style.opacity = '0';
          }, 115);
        }, 210);
      }
      blinkTimer = setTimeout(blink, 1900 + Math.random() * 3200);
    };
    blinkTimer = setTimeout(blink, 800 + Math.random() * 1800);
  };

  const scheduleWander = () => {
    clearTimeout(wanderTimer);
    if (!root || !visible || reduceMotion) return;
    wanderTimer = setTimeout(() => {
      if (!root || !visible || state.machine !== 'IDLE' || drag) {
        scheduleWander();
        return;
      }
      setState('WANDERING', 'wave');
      root.classList.add('is-walking');
      state.targetWalk = random([-52, -36, -24, 0]);
      say(random(['little stroll?', 'just stretching my paws', 'come on, this way ♡']));
      wanderTimer = setTimeout(() => {
        if (!root) return;
        state.targetWalk = 0;
        root.classList.remove('is-walking');
        setState('IDLE', 'idle');
        scheduleWander();
      }, 2300);
    }, 10500 + Math.random() * 14000);
  };

  const scheduleGlances = () => {
    clearTimeout(glanceTimer);
    glanceTimer = setTimeout(() => {
      if (root && visible && state.machine === 'IDLE' && Date.now() - lastActionAt > 2400) {
        state.targetEyeX = random([-4, -2.5, 2.5, 4, 0]);
        state.targetEyeY = random([-2.5, 0, 1.5, 2.5]);
        state.targetHead = random([-4, -2, 0, 2, 4]);
        setTimeout(() => {
          if (root && state.machine === 'IDLE') {
            state.targetEyeX = 0;
            state.targetEyeY = 0;
            state.targetHead = 0;
          }
        }, 700);
      }
      scheduleGlances();
    }, 2700 + Math.random() * 3100);
  };

  const scheduleEmotes = () => {
    clearTimeout(emoteTimer);
    if (!root || !visible || reduceMotion) return;
    emoteTimer = setTimeout(() => {
      if (root && visible && state.machine === 'IDLE') floatEmote();
      scheduleEmotes();
    }, 8500 + Math.random() * 12000);
  };

  const getActiveSlide = () => {
    const track = document.getElementById('slides');
    if (!track) return null;
    const slides = track.querySelectorAll('.slide');
    if (!slides.length) return null;
    const index = clamp(Math.round(track.scrollLeft / Math.max(track.clientWidth, 1)), 0, slides.length - 1);
    slideIndex = index;
    return { slide: slides[index], index };
  };

  const reactToSlide = (force = false) => {
    const active = getActiveSlide();
    if (!active || !active.slide) return;
    const now = Date.now();
    if (!force && now - lastSlideReaction < 1500) return;
    lastSlideReaction = now;
    const slide = active.slide;
    const heading = (slide.querySelector('h1,h2,h3')?.textContent || '').toLowerCase();
    const category = [
      'proposal', 'question', 'compliment', 'balloon', 'game', 'scratch',
      'sticker', 'gallery', 'note', 'attention', 'celebration'
    ].find((word) => (slide.id + ' ' + heading + ' ' + slide.textContent).toLowerCase().includes(word));

    if (active.index === 0) react('hello', { message: 'the little note begins ♡' });
    else if (active.index === 1) react('love', { message: 'i wanted you to know something' });
    else if (active.index === 2) react('shy', { message: 'you are making me blush too' });
    else if (active.index === 3) react('curious', { message: 'a little letter... what could it be?' });
    else if (active.index === 4) react('game', { message: 'quick, catch a little sparkle!' });
    else if (active.index === 5) react('curious', { message: 'what is hiding underneath?' });
    else if (active.index === 6) react('gallery', { message: 'tiny sticker appreciation club' });
    else if (active.index === 7) react('notes', { message: 'a little note worth keeping ♡' });
    else if (active.index === 8) react('thinking', { message: 'let me calculate the love...' });
    else if (active.index === 9) react('shy', { message: 'your answer, whenever you are ready ♡' });
    else if (active.index >= 10) react('wave', { message: 'thank you for reading ♡' });
    else if (category) react('curious');
  };

  const onPointerMove = (event) => {
    if (!root || !visible) return;
    if (drag && drag.id === event.pointerId) return;
    const rect = root.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height * 0.43;
    const dx = event.clientX - cx;
    const dy = event.clientY - cy;
    const distance = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);
    const gaze = Math.min(1, distance / 240);
    state.targetEyeX = Math.cos(angle) * gaze * 4.6;
    state.targetEyeY = Math.sin(angle) * gaze * 3.7;
    state.cursorX = event.clientX;
    state.cursorY = event.clientY;

    const now = performance.now();
    const elapsed = Math.max(1, now - lastPointer.time);
    const speed = Math.hypot(event.clientX - lastPointer.x, event.clientY - lastPointer.y) / elapsed;
    lastPointer = { x: event.clientX, y: event.clientY, time: now };

    if (distance < 235) {
      setState('CURIOUS', 'curious');
      const lean = clamp((235 - distance) / 235, 0, 1);
      state.targetLeanX = Math.cos(angle) * lean * 5;
      state.targetLeanY = Math.sin(angle) * lean * 4 - lean * 2;
    } else {
      state.targetLeanX = 0;
      state.targetLeanY = 0;
      if (state.machine === 'CURIOUS') setState('TRACKING', 'idle');
      else if (state.machine === 'IDLE') setState('TRACKING', state.mood);
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (root && state.machine === 'TRACKING') setState('IDLE', 'idle');
      }, 1600);
    }
    state.targetHead = clamp((dx / Math.max(rect.width, 1)) * 12, -9, 9);

    if (speed > 1.05) {
      state.eyesWide = true;
      state.targetPaw = clamp((angle * 180) / Math.PI + 90, -65, 65);
    } else {
      state.eyesWide = false;
      state.targetPaw = 0;
    }
    root.classList.toggle('is-pointing', state.eyesWide);
    root.classList.toggle('is-near-cursor', distance < 150);

    const hoverTarget = event.target instanceof Element
      ? event.target.closest('.gallery-button, .compliment-card, #balloon, #measure, .envelope-button')
      : null;
    if (hoverTarget && hoverTarget !== lastHoverTarget && Date.now() - lastActionAt > 1200) {
      lastHoverTarget = hoverTarget;
      if (hoverTarget.classList.contains('gallery-button')) react('gallery', { message: 'ooh, look at these little things ♡' });
      else if (hoverTarget.classList.contains('compliment-card')) react('shy', { message: 'you are making me blush' });
      else if (hoverTarget.id === 'balloon') react('curious', { message: 'are we popping that?' });
      else if (hoverTarget.id === 'measure') react('thinking', { message: 'trying to find the right words...' });
      else if (hoverTarget.classList.contains('envelope-button')) react('notes', { message: 'a tiny secret note?' });
      lastActionAt = Date.now();
    } else if (!hoverTarget) {
      lastHoverTarget = null;
    }
  };

  const onPointerLeave = () => {
    state.targetEyeX = 0;
    state.targetEyeY = 0;
    state.targetHead = 0;
    state.targetLeanX = 0;
    state.targetLeanY = 0;
    state.targetPaw = 0;
    state.eyesWide = false;
    if (root) {
      root.classList.remove('is-pointing', 'is-near-cursor');
      if (state.machine === 'TRACKING' || state.machine === 'CURIOUS') setState('IDLE', 'idle');
    }
  };

  const onPageClick = (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target || !root || root.contains(target)) return;
    const control = target.closest('button,a,[role="button"],.gallery-button,.compliment-card');
    if (!control) return;
    const id = (control.id || '').toLowerCase();
    const label = ((control.getAttribute('aria-label') || '') + ' ' + (control.textContent || '')).toLowerCase();
    const active = getActiveSlide();
    const index = active ? active.index : slideIndex;
    const now = Date.now();
    if (now - lastActionAt < 700) return;

    if (id === 'start') react('wave', { message: 'there we go, let us start ♡' });
    else if (id === 'proposalyes') react('love', { message: 'you just made me smile ♡' });
    else if (id === 'proposalmaybe') react('thinking', { message: 'take all the time you need' });
    else if (id === 'proposalno') react('wave', { message: 'thank you for being honest' });
    else if (id === 'gotoproposal') react('wave', { message: 'here comes the question ♡' });
    else if (id === 'measure') react('success', { message: 'zero pressure, promise ♡' });
    else if (id === 'musicBtn' || /music|song|playlist/.test(label)) react('music');
    else if (control.classList.contains('gallery-button') || index === 6) react('gallery');
    else if (control.classList.contains('compliment-card') || index === 2) react('shy');
    else if (index === 3 || /letter|question|balloon|wish|pop/.test(label)) react('curious', { message: 'there is a little question inside ♡' });
    else if (index === 4 || /catch|collect|heart/.test(label)) react('game');
    else if (index === 5 || /scratch|reveal/.test(label)) react('curious', { message: 'ooh, what is hiding here?' });
    else if (index === 7 || /note|envelope/.test(label)) react('notes');
    else if (/next|previous|page|replay|continue/.test(label)) react('wave');
    else return;
    lastActionAt = now;
  };

  const onStoryScroll = () => {
    clearTimeout(moodTimer);
    clearTimeout(timer);
    const track = document.getElementById('slides');
    if (!track) return;
    const nextIndex = clamp(Math.round(track.scrollLeft / Math.max(track.clientWidth, 1)), 0, track.querySelectorAll('.slide').length - 1);
    if (nextIndex === slideIndex) return;
    slideIndex = nextIndex;
    clearTimeout(timer);
    timer = setTimeout(() => reactToSlide(true), 230);
  };

  const onWindowScroll = () => {
    if (!root) return;
    const goingDown = window.scrollY > (onWindowScroll.lastY || 0);
    onWindowScroll.lastY = window.scrollY;
    if (Date.now() - lastSlideReaction < 800) return;
    if (goingDown) react('wave', { message: 'look at you go ♡' });
    else react('curious', { message: 'going back for a look?' });
    lastSlideReaction = Date.now();
  };

  const installEvents = () => {
    const track = document.getElementById('slides');
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onPointerLeave);
    document.addEventListener('click', onPageClick, true);
    track?.addEventListener('scroll', onStoryScroll, { passive: true });
    window.addEventListener('scroll', onWindowScroll, { passive: true });
  };

  const teardown = () => {
    window.removeEventListener('pointermove', onPointerMove);
    document.documentElement.removeEventListener('pointerleave', onPointerLeave);
    document.removeEventListener('click', onPageClick, true);
    document.getElementById('slides')?.removeEventListener('scroll', onStoryScroll);
    window.removeEventListener('scroll', onWindowScroll);
    cancelAnimationFrame(rafId);
    clearTimeout(startTimer);
    clearTimeout(bubbleTimer);
    clearTimeout(moodTimer);
    clearTimeout(blinkTimer);
    clearTimeout(wanderTimer);
    clearTimeout(emoteTimer);
    clearTimeout(glanceTimer);
  };

  // React gets priority. This runtime only mounts if a real React mascot did not
  // appear; it still uses the same rich state machine on basic static hosting.
  observer = new MutationObserver(() => {
    if (mount.querySelector('.ym-mascot-fixed')) {
      destroyed = true;
      teardown();
      root?.remove();
      launcher?.remove();
      root = null;
      launcher = null;
      if (window.YaminiMascot === api) delete window.YaminiMascot;
      observer.disconnect();
    }
  });
  observer.observe(mount, { childList: true, subtree: true });

  installEvents();
  window.YaminiMascot = api;
  window.addEventListener('yamini-mascot:react', (event) => {
    const detail = event.detail || {};
    if (detail.type) react(detail.type, detail);
    else if (detail.mood) api.setMood(detail.mood, detail.message);
  });

  startTimer = setTimeout(() => {
    if (!mount.querySelector('.ym-mascot-fixed')) {
      buildFallback();
    }
  }, 1200);

  window.addEventListener('pagehide', teardown, { once: true });
})();