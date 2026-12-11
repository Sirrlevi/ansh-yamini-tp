(() => {
  'use strict';

  const root = document.getElementById('yamini-mascot-root');
  if (!root) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const random = (items) => items[Math.floor(Math.random() * items.length)];
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  root.className = 'ym-root';
  root.setAttribute('aria-label', 'Yamini birthday mascot');
  root.innerHTML = [
    '<div class="ym-speech" id="ym-speech" role="status" aria-live="polite" aria-atomic="true"></div>',
    '<button class="ym-hide" type="button" aria-label="Hide the mascot" title="Hide mascot">×</button>',
    '<button class="ym-character-button" type="button" aria-label="Interact with the little mascot" aria-describedby="ym-speech">',
    '  <span class="ym-figure">',
    '    <svg class="ym-art" viewBox="0 0 220 230" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">',
    '      <ellipse cx="111" cy="216" rx="48" ry="7" fill="#4b2d2d" opacity=".10"/>',
    '      <g class="ym-body">',
    '        <path d="M77 129c-13 7-22 23-22 43 0 23 13 34 31 34h49c21 0 34-13 34-34 0-20-10-36-25-44" fill="#fffdfb" stroke="#402626" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>',
    '        <path d="M82 187c-10 9-11 20-5 26 7 7 21 5 31 3 8-2 12-7 12-15" fill="#fffdfb" stroke="#402626" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>',
    '        <path d="M124 201c4 12 17 17 29 14 11-3 16-13 12-23" fill="#fffdfb" stroke="#402626" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>',
    '        <path d="M94 166c10 8 23 8 34 0" fill="none" stroke="#f4dfe1" stroke-width="4" stroke-linecap="round" opacity=".8"/>',
    '      </g>',
    '      <g class="ym-ears">',
    '        <path d="M60 62C43 54 42 34 55 22c12-11 31-5 36 12" fill="#fffdfb" stroke="#402626" stroke-width="7" stroke-linejoin="round"/>',
    '        <path d="M66 48c-8-5-8-14-2-18 6-4 13 0 15 8" fill="#f5b9c5"/>',
    '        <path d="M150 36c10-15 31-17 43-4 12 13 8 34-7 43" fill="#fffdfb" stroke="#402626" stroke-width="7" stroke-linejoin="round"/>',
    '        <path d="M166 42c7-6 16-4 19 3 3 7-2 13-9 15" fill="#f5b9c5"/>',
    '      </g>',
    '      <path d="M54 83c0-31 23-54 57-57 36-3 64 19 68 51 5 36-17 68-56 72-40 4-69-22-69-66Z" fill="#fffdfb" stroke="#402626" stroke-width="7" stroke-linejoin="round"/>',
    '      <ellipse cx="71" cy="108" rx="13" ry="8" fill="#f5b6c2" opacity=".72"/>',
    '      <ellipse cx="151" cy="108" rx="13" ry="8" fill="#f5b6c2" opacity=".72"/>',
    '      <g class="ym-eyes-open">',
    '        <g class="ym-pupils">',
    '          <ellipse cx="84" cy="83" rx="4.2" ry="6.7" fill="#382322"/>',
    '          <ellipse cx="132" cy="83" rx="4.2" ry="6.7" fill="#382322"/>',
    '          <circle cx="85.5" cy="80.5" r="1.5" fill="#fff"/>',
    '          <circle cx="133.5" cy="80.5" r="1.5" fill="#fff"/>',
    '        </g>',
    '      </g>',
    '      <g class="ym-eyes-happy" fill="none" stroke="#402626" stroke-width="5.5" stroke-linecap="round">',
    '        <path d="M75 86q9-11 18 0"/>',
    '        <path d="M123 86q9-11 18 0"/>',
    '      </g>',
    '      <g class="ym-eyes-sleepy" fill="none" stroke="#402626" stroke-width="5.5" stroke-linecap="round">',
    '        <path d="M75 87q9-2 18 0"/>',
    '        <path d="M123 87q9-2 18 0"/>',
    '      </g>',
    '      <g class="ym-eyes-shy" fill="none" stroke="#402626" stroke-width="5" stroke-linecap="round">',
    '        <path d="M77 85l8 4 8-4"/>',
    '        <path d="M125 85l8 4 8-4"/>',
    '      </g>',
    '      <g class="ym-mouth-neutral">',
    '        <path d="M103 91q6 5 12 0" fill="none" stroke="#402626" stroke-width="4.5" stroke-linecap="round"/>',
    '        <path d="M109 93v5m0 0q-5 6-10 1m10-1q5 6 10 1" fill="none" stroke="#402626" stroke-width="3.7" stroke-linecap="round" stroke-linejoin="round"/>',
    '      </g>',
    '      <g class="ym-mouth-smile">',
    '        <path d="M101 92q10 14 21 0" fill="#f28da3" stroke="#402626" stroke-width="4" stroke-linecap="round"/>',
    '        <path d="M105 95q6 4 12 0" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>',
    '      </g>',
    '      <g class="ym-mouth-o">',
    '        <ellipse cx="111" cy="98" rx="6" ry="8" fill="#9e5369" stroke="#402626" stroke-width="3.5"/>',
    '      </g>',
    '      <g class="ym-arm ym-arm-idle" fill="#fffdfb" stroke="#402626" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round">',
    '        <path d="M74 133c-19 6-27 20-24 33 2 10 11 14 20 10 7-3 11-11 12-19"/>',
    '        <path d="M147 132c18 5 25 18 23 31-2 11-11 15-20 11-7-3-10-10-10-18"/>',
    '      </g>',
    '      <g class="ym-arm ym-arm-hug" fill="#fffdfb" stroke="#402626" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round">',
    '        <path d="M75 139c-7 15 1 27 13 27 7 0 12-6 16-12"/>',
    '        <path d="M147 138c8 15 1 28-11 28-7 0-12-6-16-12"/>',
    '      </g>',
    '      <g class="ym-arm ym-arm-wave" fill="#fffdfb" stroke="#402626" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round">',
    '        <path d="M148 137c15-10 20-25 15-37-4-9-13-11-20-5-5 4-7 12-5 19"/>',
    '        <path d="M71 137c-13 8-17 19-13 29 4 8 12 10 19 5"/>',
    '        <path d="M145 85q-5-15 5-23" fill="none" stroke="#402626" stroke-width="4.5"/>',
    '      </g>',
    '      <g class="ym-arm ym-arm-shy" fill="#fffdfb" stroke="#402626" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round">',
    '        <path d="M72 137c-7-15-4-29 8-32 10-2 16 7 19 18"/>',
    '        <path d="M149 137c7-15 4-29-8-32-10-2-16 7-19 18"/>',
    '      </g>',
    '      <g class="ym-arm ym-arm-up" fill="#fffdfb" stroke="#402626" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round">',
    '        <path d="M72 135c-18-4-25-17-20-29 4-9 14-10 20-3"/>',
    '        <path d="M149 135c18-4 25-17 20-29-4-9-14-10-20-3"/>',
    '      </g>',
    '      <g class="ym-heart-hug">',
    '        <path d="M111 177c-8-7-36-22-36-43 0-15 19-23 36-5 17-18 36-10 36 5 0 21-28 36-36 43Z" fill="#f39aad" stroke="#d85f7b" stroke-width="5" stroke-linejoin="round"/>',
    '        <ellipse cx="132" cy="139" rx="6" ry="3.5" transform="rotate(35 132 139)" fill="#fff" opacity=".9"/>',
    '      </g>',
    '      <g class="ym-heart-float">',
    '        <path d="M183 39c-5-7-17-4-17 5 0 9 17 18 17 18s17-9 17-18c0-9-12-12-17-5Z" fill="#f39aad" stroke="#d85f7b" stroke-width="3.5" stroke-linejoin="round"/>',
    '        <circle cx="189" cy="45" r="2.5" fill="#fff"/>',
    '      </g>',
    '      <g class="ym-cheer-stars" fill="#e98ca1">',
    '        <path d="m35 71 3 7 7 3-7 3-3 7-3-7-7-3 7-3Z"/>',
    '        <path d="m184 123 2.5 5.5 5.5 2.5-5.5 2.5-2.5 5.5-2.5-5.5-5.5-2.5 5.5-2.5Z"/>',
    '      </g>',
    '    </svg>',
    '  </span>',
    '</button>',
    '<span class="ym-tap-hint" aria-hidden="true">tap me ♡</span>'
  ].join('');

  const speech = root.querySelector('.ym-speech');
  const character = root.querySelector('.ym-character-button');
  const pupils = root.querySelector('.ym-pupils');
  const launcher = document.createElement('button');
  launcher.type = 'button';
  launcher.className = 'ym-reopen';
  launcher.hidden = true;
  launcher.setAttribute('aria-label', 'Show the little mascot');
  launcher.title = 'Show mascot';
  launcher.innerHTML = '<span aria-hidden="true">♡</span>';
  document.body.appendChild(launcher);

  const moods = ['idle', 'happy', 'love', 'curious', 'sleepy', 'wave', 'shy', 'thinking', 'celebrate'];
  const presets = {
    hello: { mood: 'wave', messages: ['hi there ♡', 'oh, hello you', 'i was waiting for you'] },
    love: { mood: 'love', messages: ['a little love, just for you', 'sending the biggest tiny hug', 'you deserve all the hearts'] },
    success: { mood: 'celebrate', messages: ['you did it!!', 'that deserves a tiny celebration', 'look at you go ✨'] },
    cute: { mood: 'happy', messages: ['that was adorable', 'hehe, cute', 'i saw that ♡'] },
    curious: { mood: 'curious', messages: ['what are we looking at?', 'hmm... interesting', 'tell me more'] },
    sleepy: { mood: 'sleepy', messages: ['tiny recharge break?', 'just resting my little paws', 'shhh... cozy mode'] },
    shy: { mood: 'shy', messages: ['oh stop, you are making me blush', 'well... thank you ♡', 'hehe, shy now'] },
    thinking: { mood: 'thinking', messages: ['hmm, let me think', 'one tiny thought...', 'i have a feeling about this'] },
    wave: { mood: 'wave', messages: ['this way!', 'come along ♡', 'on to the next little thing'] },
    tap: { mood: 'happy', messages: ['boop!', 'you found me', 'one heart for you', 'hehe ♡'] }
  };

  let moodTimer = 0;
  let speechTimer = 0;
  let idleTimer = 0;
  let blinkTimer = 0;
  let lastReactionAt = 0;
  let currentSlide = -1;
  let pointerFrame = 0;

  function showBubble(message) {
    if (!message) return;
    window.clearTimeout(speechTimer);
    speech.textContent = String(message).slice(0, 120);
    speech.classList.add('is-visible');
    speechTimer = window.setTimeout(() => speech.classList.remove('is-visible'), 3600);
  }

  function setMood(mood, message, duration) {
    const nextMood = moods.includes(mood) ? mood : 'idle';
    root.dataset.mood = nextMood;
    window.clearTimeout(moodTimer);
    if (message) showBubble(message);
    if (nextMood !== 'idle' && duration !== 0) {
      moodTimer = window.setTimeout(() => {
        root.dataset.mood = 'idle';
      }, typeof duration === 'number' ? duration : 3100);
    }
  }

  function createHearts(amount) {
    if (reducedMotion) return;
    const total = Math.min(amount || 5, 12);
    for (let i = 0; i < total; i += 1) {
      const heart = document.createElement('span');
      heart.className = 'ym-heart-particle';
      heart.textContent = random(['♡', '♥', '✦', '🩷']);
      heart.style.setProperty('--ym-dx', (Math.random() * 100 - 50) + 'px');
      heart.style.setProperty('--ym-delay', (Math.random() * 180) + 'ms');
      heart.style.left = (25 + Math.random() * 50) + '%';
      root.appendChild(heart);
      window.setTimeout(() => heart.remove(), 1500);
    }
  }

  function react(type, options) {
    let preset = presets[type] || presets.tap;
    let message = options && options.message;
    let mood = options && options.mood;
    if (typeof type === 'object' && type) {
      mood = type.mood || mood;
      message = type.message || message;
      preset = presets[type.type] || preset;
    }
    setMood(mood || preset.mood, message || random(preset.messages));
    if (mood === 'love' || preset.mood === 'love' || preset.mood === 'celebrate') createHearts(7);
    lastReactionAt = Date.now();
  }

  function show() {
    root.hidden = false;
    launcher.hidden = true;
    setMood('wave', 'hi, i am right here ♡', 2600);
    scheduleIdle();
    scheduleBlink();
  }

  function hide() {
    root.hidden = true;
    launcher.hidden = false;
    window.clearTimeout(blinkTimer);
    window.clearTimeout(idleTimer);
  }

  function scheduleIdle() {
    window.clearTimeout(idleTimer);
    if (root.hidden) return;
    idleTimer = window.setTimeout(() => {
      if (Date.now() - lastReactionAt > 15000) setMood('sleepy', '', 0);
    }, 17000);
  }

  function scheduleBlink() {
    window.clearTimeout(blinkTimer);
    if (root.hidden || document.hidden) return;
    blinkTimer = window.setTimeout(() => {
      root.classList.add('is-blinking');
      window.setTimeout(() => root.classList.remove('is-blinking'), 145);
      scheduleBlink();
    }, 1900 + Math.random() * 3000);
  }

  function trackEyes(event) {
    if (root.hidden || !pupils || root.dataset.mood === 'shy') return;
    if (pointerFrame) return;
    pointerFrame = window.requestAnimationFrame(() => {
      pointerFrame = 0;
      const box = character.getBoundingClientRect();
      const centerX = box.left + box.width / 2;
      const centerY = box.top + box.height * 0.38;
      const dx = clamp((event.clientX - centerX) / Math.max(box.width, 1) * 5, -2.8, 2.8);
      const dy = clamp((event.clientY - centerY) / Math.max(box.height, 1) * 5, -2.2, 2.2);
      pupils.setAttribute('transform', 'translate(' + dx.toFixed(2) + ' ' + dy.toFixed(2) + ')');
    });
  }

  character.addEventListener('click', () => {
    react('tap');
    createHearts(5);
    character.classList.remove('is-booped');
    void character.offsetWidth;
    character.classList.add('is-booped');
  });

  root.querySelector('.ym-hide').addEventListener('click', hide);
  launcher.addEventListener('click', show);

  const startButton = document.getElementById('start');
  if (startButton) {
    startButton.addEventListener('click', () => {
      window.setTimeout(show, 700);
    });
  } else {
    show();
  }

  document.addEventListener('pointermove', trackEyes, { passive: true });
  document.addEventListener('pointerdown', scheduleIdle, { passive: true });
  document.addEventListener('keydown', scheduleIdle);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) window.clearTimeout(blinkTimer);
    else scheduleBlink();
  });

  document.addEventListener('click', (event) => {
    if (root.contains(event.target) || launcher.contains(event.target)) return;
    const target = event.target.closest('button, a, [role="button"]');
    if (!target) return;
    const label = ((target.getAttribute('aria-label') || '') + ' ' + (target.textContent || '')).toLowerCase();
    const now = Date.now();
    if (now - lastReactionAt < 850) return;
    lastReactionAt = now;

    if (/hug|embrace/.test(label)) react('love');
    else if (/balloon|pop|wish/.test(label)) react('success', { message: 'pop! one little wish for you ♡' });
    else if (/heart|catch|collect|game/.test(label)) react('success', { message: 'another little heart, collected!' });
    else if (/music|song|playlist|pause/.test(label)) react('happy', { message: 'a little soundtrack for the moment ♡' });
    else if (/note|envelope|scratch|reveal/.test(label)) react('love', { message: 'something sweet, just for you' });
    else if (/next|previous|page|replay|continue/.test(label)) react('wave');
    else if (/instagram|open in/.test(label)) react('wave', { message: 'have a lovely little moment ♡' });
    else react('cute');
    scheduleIdle();
  });

  const story = document.getElementById('slides');
  if (story) {
    let scrollQueued = false;
    story.addEventListener('scroll', () => {
      if (scrollQueued) return;
      scrollQueued = true;
      window.requestAnimationFrame(() => {
        scrollQueued = false;
        const index = Math.round(story.scrollLeft / Math.max(story.clientWidth, 1));
        if (index === currentSlide) return;
        currentSlide = index;
        if (index === 0) setMood('happy', 'the birthday story begins ♡');
        else if (index === 2) setMood('love', 'only nice things to say here');
        else if (index === 10) setMood('wave', 'one last little stop');
        else setMood('curious', random(['what is next?', 'looking around with you', 'this page is sweet']));
        lastReactionAt = Date.now();
        scheduleIdle();
      });
    }, { passive: true });
  }

  window.YaminiMascot = Object.freeze({
    react: react,
    setMood: setMood,
    say: showBubble,
    show: show,
    hide: hide
  });
})();