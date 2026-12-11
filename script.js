import proposalNames from './names.json';

(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const hearts = ['♡', '♥', '✦', '🌸', '🎀', '✨', '🩷'];
  const proposalBits = ['♡', '♥', '✦', '🌸', '✨', '🩷'];
  const pick = list => list[Math.floor(Math.random() * list.length)];
  const rand = (min, max) => min + Math.random() * (max - min);

  const intro = $('#intro');
  const track = $('#slides');
  const topbar = $('#topbar');
  const storyControls = $('#storyControls');
  const progressTrack = $('#progressTrack');
  const progressBar = $('#progressBar');
  const pages = $$('.slide', track);
  const prevButton = $('#prev');
  const nextButton = $('#next');
  const pageDots = $('#pageDots');
  let activePage = 0;
  let scrollFrame = 0;

  const cleanName = (value, fallback) =>
    typeof value === 'string' && value.trim() ? value.trim() : fallback;
  const proposalForName = cleanName(proposalNames.proposalFor, 'Priya');
  const proposedByName = cleanName(proposalNames.proposedBy, 'Neeraj');
  const creditsName = cleanName(proposalNames.credits, 'Neeraj');

  function applySelectedName(name) {
    $$('.selected-name').forEach(item => { item.textContent = name; });
    $$('.proposed-by-name').forEach(item => { item.textContent = proposedByName; });
    $$('.credits-name').forEach(item => { item.textContent = creditsName; });
    $('#intro').setAttribute('aria-label', `A personal note for ${name}`);
    $('#slides').setAttribute('aria-label', `A little personal note for ${name}`);
    const pageTitle = `A little question for ${name} ♡`;
    document.title = pageTitle;
    $('#pageTitle').textContent = pageTitle;
    const description = `A personal note for ${name}. One honest question, with no pressure to answer a certain way.`;
    $('#pageDescription').content = description;
    $('#ogTitle').content = pageTitle;
    $('#ogDescription').content = description;
    $('#ogImageAlt').content = `A little note for ${name}`;
    $('#twitterTitle').content = pageTitle;
    $('#twitterDescription').content = description;
  }
  applySelectedName(proposalForName);

  function burst(x, y, count = 18, symbols = hearts) {
    const total = reducedMotion ? Math.min(5, count) : count;
    for (let index = 0; index < total; index += 1) {
      const particle = document.createElement('span');
      const angle = rand(0, Math.PI * 2);
      const distance = rand(42, 145);
      const dx = Math.cos(angle) * distance;
      const dy = Math.sin(angle) * distance - 24;
      particle.className = 'fx';
      particle.textContent = pick(symbols);
      particle.style.left = `${x}px`;
      particle.style.top = `${y}px`;
      particle.style.fontSize = `${rand(14, 27)}px`;
      document.body.appendChild(particle);
      const animation = typeof particle.animate === 'function' ? particle.animate([
        { transform: 'translate(-50%, -50%) scale(.3)', opacity: 1 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${rand(-35, 35)}deg)`, opacity: 0 }
      ], { duration: reducedMotion ? 250 : rand(650, 1050), easing: 'cubic-bezier(.2,.7,.25,1)' }) : null;
      if (animation) animation.onfinish = () => particle.remove();
      else setTimeout(() => particle.remove(), 0);
    }
  }

  function chime() {
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      const context = new AudioContextClass();
      const now = context.currentTime;
      [784, 988, 1175].forEach((frequency, index) => {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = 'sine';
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(.0001, now + index * .08);
        gain.gain.exponentialRampToValueAtTime(.07, now + index * .08 + .025);
        gain.gain.exponentialRampToValueAtTime(.0001, now + index * .08 + .38);
        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.start(now + index * .08);
        oscillator.stop(now + index * .08 + .4);
      });
      setTimeout(() => context.close(), 700);
    } catch (_) {
      // Audio feedback is optional; the interaction still works without it.
    }
  }

  function updateNavigation(index) {
    activePage = Math.max(0, Math.min(pages.length - 1, index));
    $('#currentPage').textContent = String(activePage + 1).padStart(2, '0');
    $('#pageTotal').textContent = String(pages.length).padStart(2, '0');
    progressBar.style.width = `${((activePage + 1) / pages.length) * 100}%`;
    prevButton.disabled = activePage === 0;
    nextButton.disabled = activePage === pages.length - 1;
    $$('.page-dot', pageDots).forEach((dot, dotIndex) => {
      if (dotIndex === activePage) dot.setAttribute('aria-current', 'step');
      else dot.removeAttribute('aria-current');
    });
    if (pages[activePage].id === 'gameSlide') startGameLoop();
    else stopGameLoop();
  }

  function goToPage(index) {
    const nextIndex = Math.max(0, Math.min(pages.length - 1, index));
    const pageWidth = track.clientWidth || window.innerWidth;
    const targetLeft = nextIndex * pageWidth;

    // Scroll the horizontal story container itself. scrollIntoView() can scroll
    // an inner slide or the page viewport on some mobile browsers instead.
    try {
      if (typeof track.scrollTo === 'function') {
        track.scrollTo({
          left: targetLeft,
          top: 0,
          behavior: reducedMotion ? 'auto' : 'smooth'
        });
      } else {
        track.scrollLeft = targetLeft;
      }
    } catch (_) {
      track.scrollLeft = targetLeft;
    }

    updateNavigation(nextIndex);
  }

  pageDots.innerHTML = pages.map((_, index) => `<button class="page-dot" type="button" aria-label="Go to page ${index + 1}"${index === 0 ? ' aria-current="step"' : ''}></button>`).join('');
  $$('.page-dot', pageDots).forEach((dot, index) => dot.addEventListener('click', () => goToPage(index)));
  prevButton.addEventListener('click', () => goToPage(activePage - 1));
  nextButton.addEventListener('click', () => goToPage(activePage + 1));

  track.addEventListener('scroll', () => {
    cancelAnimationFrame(scrollFrame);
    scrollFrame = requestAnimationFrame(() => {
      const width = track.clientWidth || window.innerWidth;
      updateNavigation(Math.round(track.scrollLeft / width));
    });
  }, { passive: true });
  window.addEventListener('resize', () => goToPage(activePage));
  window.addEventListener('keydown', event => {
    if ($('#lightbox').hidden === false) {
      if (event.key === 'Escape') closeLightbox();
      return;
    }
    if (!$('#songMenu').hidden && event.key === 'Escape') {
      closeSongMenu();
      musicButton.focus();
      return;
    }
    if (event.target.matches('input, textarea, [contenteditable="true"]')) return;
    if (event.key === 'ArrowRight') goToPage(activePage + 1);
    if (event.key === 'ArrowLeft') goToPage(activePage - 1);
  });
  $('#pageTotal').textContent = String(pages.length).padStart(2, '0');

  $('#start').addEventListener('click', event => {
    const box = event.currentTarget.getBoundingClientRect();
    burst(box.left + box.width / 2, box.top + box.height / 2, 25, proposalBits);
    intro.classList.add('is-dismissed');
    intro.setAttribute('aria-hidden', 'true');
    topbar.hidden = false;
    storyControls.hidden = false;
    progressTrack.hidden = false;
    track.hidden = false;
    requestAnimationFrame(() => {
      track.focus({ preventScroll: true });
      updateNavigation(0);
    });
    // Start the soundtrack from this deliberate tap. Mobile browsers require
    // audio playback to begin directly inside a user gesture.
    if (!currentSong && availableSongs.length) void playSong(pick(availableSongs));
    setTimeout(() => { intro.hidden = true; }, 760);
  });

  // Discover public audio files from this repository's audio/ folder on demand.
  const music = $('#bgm');
  const musicButton = $('#musicBtn');
  const songMenu = $('#songMenu');
  const playlist = $('#playlist');
  const nowPlaying = $('#nowPlaying');
  const songStatus = $('#songStatus');
  const musicToggle = $('#musicToggle');
  const githubAudioApi = 'https://api.github.com/repos/Sirrlevi/ansh-yamini-tp/contents/audio?ref=main';
  const audioExtensions = /\.(mp3|m4a|aac|ogg|wav|flac|opus|webm)$/i;
  const localFallbackSongs = [
    { title: 'High On You', url: 'audio/High-On-You.mp3' },
    { title: 'Hypnotic', url: 'audio/hypnotic.mp3' }
  ];
  let availableSongs = localFallbackSongs.slice();
  let currentSong = null;
  let playlistLoaded = false;
  let playlistRequest = null;
  music.volume = .45;
  music.loop = true;

  function trackTitle(filename) {
    return filename.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase());
  }
  function renderPlaylist(songs) {
    playlist.replaceChildren();
    if (!songs.length) {
      const empty = document.createElement('li');
      empty.className = 'song-empty';
      empty.textContent = 'No audio files yet. Upload an MP3, M4A, OGG, or WAV file to the repo’s audio/ folder.';
      playlist.appendChild(empty);
      return;
    }
    songs.forEach(song => {
      const item = document.createElement('li');
      const button = document.createElement('button');
      const title = document.createElement('span');
      const state = document.createElement('span');
      button.type = 'button';
      button.className = 'song-option';
      button.setAttribute('aria-current', String(currentSong?.title === song.title));
      title.className = 'song-option-name';
      title.textContent = song.title;
      state.className = 'song-option-state';
      state.setAttribute('aria-hidden', 'true');
      state.textContent = currentSong?.title === song.title && !music.paused ? '♫' : '▶';
      button.append(title, state);
      button.addEventListener('click', () => playSong(song));
      item.appendChild(button);
      playlist.appendChild(item);
    });
  }
  function updatePlaybackControls() {
    const playing = !music.paused;
    musicToggle.disabled = !currentSong;
    musicToggle.textContent = playing ? 'Pause song' : 'Play song';
    musicButton.setAttribute('aria-pressed', String(playing));
    musicButton.title = currentSong ? `${playing ? 'Playing' : 'Selected'}: ${currentSong.title}` : 'Choose a song';
    if (availableSongs.length) renderPlaylist(availableSongs);
  }
  async function playSong(song) {
    currentSong = song;
    nowPlaying.textContent = song.title;
    songStatus.textContent = 'Starting your song…';
    music.src = song.url;
    music.load();
    updatePlaybackControls();
    try {
      await music.play();
      songStatus.textContent = `Now playing: ${song.title}`;
    } catch (_) {
      songStatus.textContent = 'Tap “Play song” to start it on this device.';
      musicToggle.textContent = 'Play song';
    }
    updatePlaybackControls();
  }
  async function loadSongs(force = false) {
    if (playlistLoaded && !force) return;
    if (playlistRequest && !force) return playlistRequest;
    playlist.replaceChildren();
    const loading = document.createElement('li');
    loading.className = 'song-empty';
    loading.textContent = 'Finding songs in audio/…';
    playlist.appendChild(loading);
    songStatus.textContent = 'Checking the GitHub playlist…';
    playlistRequest = (async () => {
      try {
        const response = await fetch(githubAudioApi, { headers: { Accept: 'application/vnd.github+json' } });
        if (!response.ok) throw new Error(`GitHub returned ${response.status}`);
        const files = await response.json();
        availableSongs = files
          .filter(file => file.type === 'file' && audioExtensions.test(file.name))
          .map(file => ({ title: trackTitle(file.name), url: file.download_url }))
          .filter(song => Boolean(song.url))
          .sort((a, b) => a.title.localeCompare(b.title));
        playlistLoaded = true;
        renderPlaylist(availableSongs);
        songStatus.textContent = currentSong
          ? `${music.paused ? 'Selected' : 'Now playing'}: ${currentSong.title}`
          : availableSongs.length
            ? 'Tap any song to play it. Add more tracks to audio/ on GitHub.'
            : 'No songs uploaded yet. Add audio files to the repo’s audio/ folder.';
      } catch (_) {
        // Local fallbacks keep repository tracks usable when GitHub is temporarily unavailable.
        availableSongs = localFallbackSongs.slice();
        playlistLoaded = false;
        renderPlaylist(availableSongs);
        songStatus.textContent = currentSong && !music.paused
          ? `Now playing: ${currentSong.title}`
          : 'Could not refresh GitHub just now; showing the current local tracks.';
      } finally {
        playlistRequest = null;
      }
    })();
    return playlistRequest;
  }
  loadSongs();
  function openSongMenu() {
    songMenu.hidden = false;
    musicButton.setAttribute('aria-expanded', 'true');
    loadSongs();
  }
  function closeSongMenu() {
    songMenu.hidden = true;
    musicButton.setAttribute('aria-expanded', 'false');
  }
  musicButton.addEventListener('click', () => songMenu.hidden ? openSongMenu() : closeSongMenu());
  $('#closeSongMenu').addEventListener('click', closeSongMenu);
  $('#refreshSongs').addEventListener('click', () => loadSongs(true));
  musicToggle.addEventListener('click', async () => {
    if (!currentSong) return;
    if (music.paused) {
      try { await music.play(); songStatus.textContent = `Now playing: ${currentSong.title}`; }
      catch (_) { songStatus.textContent = 'Could not start audio. Try selecting the song again.'; }
    } else {
      music.pause();
      songStatus.textContent = `Paused: ${currentSong.title}`;
    }
    updatePlaybackControls();
  });
  music.addEventListener('play', updatePlaybackControls);
  music.addEventListener('pause', updatePlaybackControls);
  music.addEventListener('error', () => {
    if (currentSong) songStatus.textContent = `Could not play ${currentSong.title}. Check that the audio file is uploaded correctly.`;
  });
  document.addEventListener('click', event => {
    if (!event.target.closest('.music-control')) closeSongMenu();
  });

  // Flip-to-reveal compliment cards.
  const compliments = [
    { icon: '✧', title: 'The smile', text: 'It has a way of making an ordinary moment better.' },
    { icon: '♡', title: 'Your vibe', text: 'There is something about the way you are that stands out.' },
    { icon: '✦', title: 'Talking to you', text: 'I keep wanting the conversation to last a little longer.' }
  ];
  $('#cards').innerHTML = compliments.map((item, index) => `
    <button class="compliment-card" type="button" aria-pressed="false" aria-label="Reveal compliment ${index + 1}">
      <span class="compliment-icon" aria-hidden="true">${item.icon}</span>
      <span class="compliment-title">${item.title}</span>
      <span class="compliment-copy">${item.text}</span>
    </button>`).join('');
  $$('.compliment-card').forEach(card => card.addEventListener('click', event => {
    const opening = card.getAttribute('aria-pressed') !== 'true';
    card.setAttribute('aria-pressed', String(opening));
    if (opening) {
      const box = card.getBoundingClientRect();
      burst(box.left + box.width / 2, box.top + box.height / 2, 7, ['♡', '✦', '✨']);
      chime();
    }
  }));

  // Open the little letter.
  $('#balloon').addEventListener('click', event => {
    const balloon = event.currentTarget;
    if (balloon.disabled) return;
    balloon.disabled = true;
    balloon.classList.add('is-popped');
    const box = balloon.getBoundingClientRect();
    setTimeout(() => {
      balloon.hidden = true;
      $('#balloonReveal').hidden = false;
      $('#balloonHint').hidden = true;
      burst(box.left + box.width / 2, box.top + box.height / 2, 24, proposalBits);
      chime();
    }, reducedMotion ? 20 : 330);
  });

  // A tiny heart-catching intermission. It only runs while the slide is visible.
  const game = $('#game');
  let caught = 0;
  let gameFinished = false;
  let gameTimer = 0;
  function stopGameLoop() {
    if (gameTimer) window.clearInterval(gameTimer);
    gameTimer = 0;
  }
  function spawnHeart() {
    if (gameFinished || activePage !== pages.findIndex(page => page.id === 'gameSlide')) return;
    const heart = document.createElement('button');
    heart.className = 'falling-heart';
    heart.type = 'button';
    heart.textContent = pick(['♡', '♥', '🩷', '🌸', '✦']);
    heart.setAttribute('aria-label', 'Catch this little heart');
    heart.style.left = `${rand(4, 86)}%`;
    game.appendChild(heart);
    const fall = typeof heart.animate === 'function' ? heart.animate([
      { transform: 'translateY(0) rotate(-8deg)', opacity: 0 },
      { transform: 'translateY(18px) rotate(0)', opacity: 1, offset: .08 },
      { transform: `translateY(${game.clientHeight + 75}px) rotate(${rand(-28, 28)}deg)`, opacity: .8 }
    ], { duration: reducedMotion ? 3300 : rand(2400, 3900), easing: 'linear' }) : null;
    if (fall) fall.onfinish = () => heart.remove();
    else setTimeout(() => heart.remove(), 3600);
    heart.addEventListener('click', () => {
      if (heart.dataset.caught) return;
      heart.dataset.caught = 'true';
      if (fall) fall.cancel();
      const box = heart.getBoundingClientRect();
      burst(box.left + box.width / 2, box.top + box.height / 2, 5, ['♡', '✦', '✨']);
      heart.remove();
      caught += 1;
      $('#caught').textContent = String(caught);
      if (caught >= 10) {
        gameFinished = true;
        stopGameLoop();
        $('#gameMessage').textContent = 'You caught every little heart. Consider that a tiny standing ovation.';
        chime();
        burst(innerWidth / 2, innerHeight / 2, 30, proposalBits);
      }
    }, { once: true });
  }
  function startGameLoop() {
    if (gameTimer || gameFinished) return;
    gameTimer = window.setInterval(spawnHeart, 820);
  }

  // Scratch card; works with mouse, touch, and stylus.
  (() => {
    const canvas = $('#scratchCanvas');
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) {
      canvas.hidden = true;
      return;
    }
    const gradient = context.createLinearGradient(0, 0, canvas.width, canvas.height);
    gradient.addColorStop(0, '#d99aad');
    gradient.addColorStop(.52, '#c47b96');
    gradient.addColorStop(1, '#e9bed0');
    context.fillStyle = gradient;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = 'rgba(255,255,255,.4)';
    context.font = '27px Georgia';
    for (let y = 34; y < canvas.height; y += 64) {
      for (let x = 28 + (y % 2) * 24; x < canvas.width; x += 62) context.fillText('♡', x, y);
    }
    context.fillStyle = '#fffaf8';
    context.font = '700 34px Caveat, cursive';
    context.textAlign = 'center';
    context.fillText('scratch here', canvas.width / 2, canvas.height / 2 + 10);
    context.globalCompositeOperation = 'destination-out';
    let scratching = false;
    let revealed = false;
    function scratch(event) {
      if (!scratching || revealed) return;
      const box = canvas.getBoundingClientRect();
      const x = (event.clientX - box.left) * canvas.width / box.width;
      const y = (event.clientY - box.top) * canvas.height / box.height;
      context.beginPath();
      context.arc(x, y, 26, 0, Math.PI * 2);
      context.fill();
    }
    function checkReveal() {
      if (revealed || !scratching) return;
      scratching = false;
      const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
      let clear = 0;
      let samples = 0;
      for (let alpha = 3; alpha < data.length; alpha += 32) {
        samples += 1;
        if (data[alpha] < 30) clear += 1;
      }
      if (clear / samples > .38) {
        revealed = true;
        canvas.classList.add('is-cleared');
        const box = canvas.getBoundingClientRect();
        burst(box.left + box.width / 2, box.top + box.height / 2, 18, proposalBits);
        chime();
      }
    }
    canvas.addEventListener('pointerdown', event => {
      if (revealed) return;
      scratching = true;
      canvas.setPointerCapture?.(event.pointerId);
      scratch(event);
    });
    canvas.addEventListener('pointermove', scratch);
    canvas.addEventListener('pointerup', checkReveal);
    canvas.addEventListener('pointercancel', checkReveal);
  })();

  // Small cat sticker gallery with keyboard-friendly modal preview.
  const galleryItems = [
    { file: 'hearts', label: 'Two cats with tiny hearts' },
    { file: 'split', label: 'A sweet little cat illustration' },
    { file: 'bows', label: 'Two dressed-up cats with a bow' },
    { file: 'maroon', label: 'A cute cat sticker' },
    { file: 'bats', label: 'Two little bat-costume cats' }
  ];
  $('#gallery').innerHTML = galleryItems.map((item, index) => `
    <button class="gallery-button" type="button" aria-label="View sticker ${index + 1}: ${item.label}">
      <img src="assets/${item.file}.jpg" alt="${item.label}" loading="lazy">
      <span>little lovely thing</span>
    </button>`).join('');
  const lightbox = $('#lightbox');
  const lightboxImage = $('#lightboxImage');
  function closeLightbox() {
    lightbox.hidden = true;
    lightboxImage.src = '';
  }
  $$('.gallery-button').forEach((button, index) => button.addEventListener('click', () => {
    lightboxImage.src = `assets/${galleryItems[index].file}.jpg`;
    lightboxImage.alt = galleryItems[index].label;
    lightbox.hidden = false;
    $('#closeLightbox').focus();
  }));
  $('#closeLightbox').addEventListener('click', closeLightbox);
  lightbox.addEventListener('click', event => { if (event.target === lightbox) closeLightbox(); });

  // Open an envelope to reveal a little note.
  const notes = [
    'I like how easy it is to smile when I am talking to you.',
    'I keep finding little reasons to want to know you better.',
    'I would like to make a memory with you, one simple date at a time.'
  ];
  $('#notes').innerHTML = notes.map((_, index) => `<button class="envelope-button" type="button" aria-label="Open personal note ${index + 1}" aria-pressed="false">✉</button>`).join('');
  $$('.envelope-button').forEach((button, index) => button.addEventListener('click', () => {
    $$('.envelope-button').forEach(item => item.setAttribute('aria-pressed', 'false'));
    button.setAttribute('aria-pressed', 'true');
    $('#noteReveal').textContent = notes[index];
    const box = button.getBoundingClientRect();
    burst(box.left + box.width / 2, box.top + box.height / 2, 8, ['♡', '✦']);
    chime();
  }));

  // Reassurance meter: the answer is hers, and there is genuinely no pressure.
  $('#measure').addEventListener('click', event => {
    const button = event.currentTarget;
    if (button.disabled) return;
    button.disabled = true;
    const meter = $('#meter');
    const copy = $('#meterCopy');
    const startTime = performance.now();
    const duration = reducedMotion ? 150 : 850;
    function tick(now) {
      const portion = Math.min(1, (now - startTime) / duration);
      meter.textContent = `${Math.round((1 - portion) * 100)}%`;
      if (portion < 1) requestAnimationFrame(tick);
      else {
        meter.textContent = '0%';
        copy.textContent = 'A yes, a maybe, or a no are all okay. Take your time.';
        const box = meter.getBoundingClientRect();
        burst(box.left + box.width / 2, box.top + box.height / 2, 12, ['♡', '✦', '🩷']);
        chime();
      }
    }
    requestAnimationFrame(tick);
  });

  $('#goToProposal').addEventListener('click', () => goToPage(pages.findIndex(page => page.classList.contains('slide-finale'))));

  // Give each answer the same respect. No guilt, pressure, or forced follow-up.
  const proposalResponse = $('#proposalResponse');
  function answerProposal(message, symbols) {
    proposalResponse.textContent = message;
    proposalResponse.hidden = false;
    const box = proposalResponse.getBoundingClientRect();
    if (symbols) burst(box.left + box.width / 2, box.top + box.height / 2, 18, symbols);
    chime();
  }
  $('#proposalYes').addEventListener('click', () => {
    answerProposal('You just made me smile. Let’s plan something nice together — no rush, just something we can both look forward to. ♡', ['♡', '♥', '🩷', '✨']);
  });
  $('#proposalMaybe').addEventListener('click', () => {
    answerProposal('That’s completely okay. Take all the time you need. You don’t owe me an answer right now. ♡', ['♡', '✦']);
  });
  $('#proposalNo').addEventListener('click', () => {
    answerProposal('Thank you for being honest with me. I respect how you feel, and I won’t make it awkward. ♡', ['♡']);
  });

  // Continue to the final reassurance page, or replay the note from the beginning.
  $('#lastNote').addEventListener('click', () => {
    const box = $('#lastNote').getBoundingClientRect();
    burst(box.left + box.width / 2, box.top + box.height / 2, 14, ['♡', '✦', '🩷']);
    chime();
    setTimeout(() => goToPage(pages.length - 1), reducedMotion ? 50 : 360);
  });
  $('#replay').addEventListener('click', () => goToPage(0));
})();
