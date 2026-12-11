(() => {
  'use strict';

  const mount = document.getElementById('yamini-mascot-root');
  if (!mount) return;

  let fallback = null;
  let observer = null;
  let timer = 0;
  let blinkTimer = 0;
  let idleTimer = 0;
  let lastPoint = { x: 0, y: 0, time: 0 };
  let destroyed = false;

  const removeFallback = () => {
    if (fallback) fallback.remove();
    fallback = null;
    window.clearTimeout(blinkTimer);
    window.clearTimeout(idleTimer);
    window.clearTimeout(timer);
  };

  const hasReactMascot = () => Boolean(mount.querySelector('.ym-mascot-fixed'));

  const mountFallback = () => {
    if (destroyed || hasReactMascot() || fallback) return;
    fallback = document.createElement('div');
    fallback.className = 'ym-static-mascot';
    fallback.dataset.mood = 'idle';
    fallback.innerHTML = [
      '<div class="ym-static-mascot__bubble" role="status" aria-live="polite"></div>',
      '<button class="ym-static-mascot__hide" type="button" aria-label="Hide mascot">×</button>',
      '<div class="ym-static-mascot__bear">',
      '<button class="ym-static-mascot__tap" type="button" aria-label="Tap the cute bear mascot">',
      '<svg class="ym-static-mascot__svg" viewBox="0 0 220 230" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">',
      '<ellipse cx="111" cy="216" rx="48" ry="7" fill="#4b2d2d" opacity=".1"/>',
      '<g class="ym-static-mascot__body"><path d="M77 129c-13 7-22 23-22 43 0 23 13 34 31 34h49c21 0 34-13 34-34 0-20-10-36-25-44" fill="#fffdfb" stroke="#402626" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M82 187c-10 9-11 20-5 26 7 7 21 5 31 3 8-2 12-7 12-15M124 201c4 12 17 17 29 14 11-3 16-13 12-23" fill="#fffdfb" stroke="#402626" stroke-width="7" stroke-linecap="round"/></g>',
      '<g class="ym-static-mascot__head">',
      '<g class="ym-static-mascot__ears"><path d="M60 62C43 54 42 34 55 22c12-11 31-5 36 12" fill="#fffdfb" stroke="#402626" stroke-width="7"/><path d="M66 48c-8-5-8-14-2-18 6-4 13 0 15 8" fill="#f5b9c5"/><path d="M150 36c10-15 31-17 43-4 12 13 8 34-7 43" fill="#fffdfb" stroke="#402626" stroke-width="7"/><path d="M166 42c7-6 16-4 19 3 3 7-2 13-9 15" fill="#f5b9c5"/></g>',
      '<path d="M54 83c0-31 23-54 57-57 36-3 64 19 68 51 5 36-17 68-56 72-40 4-69-22-69-66Z" fill="#fffdfb" stroke="#402626" stroke-width="7" stroke-linejoin="round"/>',
      '<g class="ym-static-mascot__cheeks"><ellipse cx="71" cy="108" rx="13" ry="8" fill="#f5a9bb" opacity=".8"/><ellipse cx="151" cy="108" rx="13" ry="8" fill="#f5a9bb" opacity=".8"/></g>',
      '<g class="ym-static-mascot__eyes-open"><g class="ym-static-mascot__pupils"><ellipse cx="84" cy="83" rx="4.3" ry="6.7" fill="#382322"/><ellipse cx="132" cy="83" rx="4.3" ry="6.7" fill="#382322"/><circle cx="85.5" cy="80.5" r="1.5" fill="#fff"/><circle cx="133.5" cy="80.5" r="1.5" fill="#fff"/></g></g>',
      '<g class="ym-static-mascot__eyes-closed" opacity="0" fill="none" stroke="#402626" stroke-width="5.5" stroke-linecap="round"><path d="M75 86q9-11 18 0"/><path d="M123 86q9-11 18 0"/></g>',
      '<path d="M103 91q6 5 12 0m-6 2v5m0 0q-5 6-10 1m10-1q5 6 10 1" fill="none" stroke="#402626" stroke-width="3.8" stroke-linecap="round"/>',
      '</g>',
      '<g class="ym-static-mascot__left-arm"><path d="M74 133c-19 6-27 20-24 33 2 10 11 14 20 10 7-3 11-11 12-19" fill="#fffdfb" stroke="#402626" stroke-width="6.5" stroke-linecap="round"/></g>',
      '<g class="ym-static-mascot__right-arm"><path d="M147 132c18 5 25 18 23 31-2 11-11 15-20 11-7-3-10-10-10-18" fill="#fffdfb" stroke="#402626" stroke-width="6.5" stroke-linecap="round"/></g>',
      '<g class="ym-static-mascot__hug-heart" opacity="0"><path d="M111 177c-8-7-36-22-36-43 0-15 19-23 36-5 17-18 36-10 36 5 0 21-28 36-36 43Z" fill="#f39aad" stroke="#d85f7b" stroke-width="5"/></g>',
      '<path d="M183 39c-5-7-17-4-17 5 0 9 17 18 17 18s17-9 17-18c0-9-12-12-17-5Z" fill="#f39aad" stroke="#d85f7b" stroke-width="3.5"/>',
      '</svg></button><span class="ym-static-mascot__hint">tap me ♡</span></div>'
    ].join('');
    mount.appendChild(fallback);

    const bubble = fallback.querySelector('.ym-static-mascot__bubble');
    const say = (text) => {
      bubble.textContent = text;
      bubble.classList.add('is-open');
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => bubble.classList.remove('is-open'), 3300);
    };
    const setMood = (mood, message) => {
      fallback.dataset.mood = mood;
      if (message) say(message);
    };
    const hearts = (count = 7) => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      for (let i = 0; i < count; i += 1) {
        const heart = document.createElement('span');
        heart.className = 'ym-static-mascot__heart';
        heart.textContent = ['♡', '♥', '🩷', '✦'][Math.floor(Math.random() * 4)];
        heart.style.setProperty('--dx', (Math.random() * 100 - 50) + 'px');
        heart.style.setProperty('--rot', (Math.random() * 40 - 20) + 'deg');
        heart.style.left = (25 + Math.random() * 50) + '%';
        fallback.appendChild(heart);
        setTimeout(() => heart.remove(), 1350);
      }
    };
    const blink = () => {
      if (!fallback || destroyed) return;
      fallback.classList.add('is-blinking');
      const eyesOpen = fallback.querySelector('.ym-static-mascot__eyes-open');
      const eyesClosed = fallback.querySelector('.ym-static-mascot__eyes-closed');
      if (eyesOpen) eyesOpen.style.opacity = '0';
      if (eyesClosed) eyesClosed.style.opacity = '1';
      setTimeout(() => {
        if (!fallback) return;
        if (eyesOpen) eyesOpen.style.opacity = '1';
        if (eyesClosed) eyesClosed.style.opacity = '0';
        fallback.classList.remove('is-blinking');
      }, 130);
      blinkTimer = setTimeout(blink, 1900 + Math.random() * 3100);
    };
    const eyes = fallback.querySelector('.ym-static-mascot__pupils');
    window.addEventListener('pointermove', (event) => {
      if (!fallback || event.pointerType === 'touch') return;
      const rect = fallback.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height * .42;
      const dx = event.clientX - cx;
      const dy = event.clientY - cy;
      const angle = Math.atan2(dy, dx);
      const distance = Math.hypot(dx, dy);
      const gaze = Math.min(1, distance / 220);
      eyes.setAttribute('transform', 'translate(' + (Math.cos(angle) * gaze * 4).toFixed(2) + ' ' + (Math.sin(angle) * gaze * 3).toFixed(2) + ')');
      if (distance < 180) setMood('curious');
    }, { passive: true });

    fallback.querySelector('.ym-static-mascot__tap').addEventListener('click', () => {
      setMood('love', ['boop!', 'you found me ♡', 'one little hug for you'][Math.floor(Math.random() * 3)]);
      hearts(9);
      fallback.classList.remove('is-booped');
      void fallback.offsetWidth;
      fallback.classList.add('is-booped');
      const hug = fallback.querySelector('.ym-static-mascot__hug-heart');
      hug.setAttribute('opacity', '1');
      setTimeout(() => { if (hug && fallback) hug.setAttribute('opacity', '0'); }, 1500);
    });
    fallback.querySelector('.ym-static-mascot__hide').addEventListener('click', () => {
      fallback.remove();
      fallback = null;
      const reopen = document.createElement('button');
      reopen.className = 'ym-static-mascot__reopen';
      reopen.type = 'button';
      reopen.textContent = '♡';
      reopen.setAttribute('aria-label', 'Show mascot again');
      reopen.addEventListener('click', () => { reopen.remove(); mountFallback(); say('i am back ♡'); });
      document.body.appendChild(reopen);
    });

    document.addEventListener('scroll', () => {
      if (!fallback) return;
      setMood('wave', 'look at you go ♡');
    }, { passive: true });
    const buttons = document.querySelectorAll('#start, #hug, #balloon, #measure, #next, #prev');
    buttons.forEach((button) => button.addEventListener('click', () => {
      if (!fallback) return;
      const label = (button.getAttribute('aria-label') || button.textContent || '').toLowerCase();
      if (/hug/.test(label)) { setMood('love', 'big tiny hug ♡'); hearts(9); }
      else if (/balloon|wish|measure/.test(label)) { setMood('celebrate', 'yay! one little celebration'); hearts(6); }
      else setMood('happy', 'i am right here ♡');
    }));

    blinkTimer = setTimeout(blink, 1200 + Math.random() * 1800);
    setTimeout(() => {
      if (!fallback) return;
      const emote = document.createElement('span');
      emote.className = 'ym-static-mascot__emote';
      emote.textContent = ['❤️', '✨', '😊', '🎀'][Math.floor(Math.random() * 4)];
      fallback.appendChild(emote);
      setTimeout(() => emote.remove(), 1700);
    }, 9000);
    say('hi, i am right here ♡');
  };

  // React is the preferred implementation. This small native-SVG version
  // takes over only if the React entry did not mount (e.g. raw static hosting).
  observer = new MutationObserver(() => {
    if (hasReactMascot()) {
      destroyed = true;
      removeFallback();
      if (observer) observer.disconnect();
    }
  });
  observer.observe(mount, { childList: true, subtree: true });
  timer = window.setTimeout(() => {
    if (!hasReactMascot()) mountFallback();
    else if (observer) observer.disconnect();
  }, 1800);
})();