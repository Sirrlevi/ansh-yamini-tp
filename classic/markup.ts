/**
 * The ONE markup source for the classic interactive proposal template.
 *
 * Output is plain HTML that script.js (initClassicStory) binds to. All user text is HTML-escaped;
 * images are resolved through `resolveImage`, so a config can never inject a URL or markup.
 * The creator credit is rendered from the CREATOR_CREDIT constant and has no config input.
 */
import {
  CREATOR_CREDIT,
  resolveSectionOrder,
  type ImageRef,
  type ProposalConfig,
} from '../supabase/functions/_shared/config.ts';

export type ResolveImage = (ref: ImageRef) => string;

const BUILTIN_ALT: Record<string, string> = {
  hearts: 'Two cats surrounded by little hearts',
  split: 'A sweet little cat illustration',
  bows: 'Two dressed-up cats with a bow',
  maroon: 'A cute cat sticker',
  bats: 'Two little bat-costume cats',
};

export function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function altFor(ref: ImageRef, caption: string, index?: number): string {
  if (caption.trim()) return caption.trim();
  const builtin = /^builtin:(\w+)$/.exec(ref);
  if (builtin && BUILTIN_ALT[builtin[1]]) return BUILTIN_ALT[builtin[1]];
  return index === undefined ? 'A photo shared in this note' : `Photo ${index + 1}`;
}

export function renderClassicMarkup(cfg: ProposalConfig, resolveImage: ResolveImage): string {
  const name = (cfg.names.nickname || cfg.names.recipient).trim();
  const from = cfg.names.proposedBy.trim();
  const c = cfg.content;

  /** Escape, then swap {name} / {from} for the spans script.js and CSS already know. */
  const fmt = (input: string): string =>
    esc(input).replace(/\{(name|from)\}/g, (_m, key: string) =>
      key === 'name'
        ? `<span class="selected-name">${esc(name)}</span>`
        : `<span class="proposed-by-name">${esc(from)}</span>`,
    );

  const title = (id: string, heading: string, emphasis: string, br: boolean): string => {
    const parts = [heading ? fmt(heading) : '', emphasis ? `<em>${fmt(emphasis)}</em>` : ''].filter(Boolean);
    return `<h2 id="${id}">${parts.join(br ? '<br>' : ' ')}</h2>`;
  };
  const photo = (ref: ImageRef | null, cls = 'section-photo'): string =>
    ref ? `<img class="${cls}" src="${esc(resolveImage(ref))}" alt="${esc(altFor(ref, ''))}" loading="lazy" decoding="async">` : '';

  const sections: Record<string, string> = {
    hero: `
    <section class="slide slide-hero" aria-labelledby="heroTitle">
      <div class="hero-orbit orbit-one" aria-hidden="true">✦</div>
      <div class="hero-orbit orbit-two" aria-hidden="true">♡</div>
      ${c.hero.image ? `<div class="hero-portrait"><img src="${esc(resolveImage(c.hero.image))}" alt="${esc(altFor(c.hero.image, ''))}"></div>` : ''}
      ${cfg.names.personalTitle ? `<p class="script-line">${esc(cfg.names.personalTitle)}</p>` : ''}
      <p class="eyebrow">${esc(c.hero.eyebrow)}</p>
      ${title('heroTitle', c.hero.heading, c.hero.emphasis, true)}
      <p class="lede">${fmt(c.hero.body)}</p>
      <div class="hero-sticker" aria-hidden="true"><span>one little</span><strong>question</strong><i>♡</i></div>
      <p class="swipe-hint">Swipe or use the arrows to read <span aria-hidden="true">↓</span></p>
    </section>`,

    confession: `
    <section class="slide" aria-labelledby="relationshipTitle">
      <p class="eyebrow">${esc(c.confession.eyebrow)}</p>
      ${photo(c.confession.image)}
      <div class="proposal-card paper-card">
        <div class="proposal-heart" aria-hidden="true">♡<i>✦</i></div>
        <p class="script-line">${fmt(c.confession.script)}</p>
        ${title('relationshipTitle', c.confession.heading, c.confession.emphasis, true)}
        <p class="body-copy">${fmt(c.confession.body)}</p>
        <div class="proposal-details"><span>NO BIG SPEECH</span><i>·</i><span>JUST ME</span></div>
      </div>
      <div class="floating-sticker sticker-flower" aria-hidden="true">🌷</div>
      <div class="floating-sticker sticker-bow" aria-hidden="true">🎀</div>
    </section>`,

    compliments: `
    <section class="slide" aria-labelledby="complimentsTitle">
      <p class="eyebrow">${esc(c.compliments.eyebrow)}</p>
      ${title('complimentsTitle', c.compliments.heading, c.compliments.emphasis, false)}
      <p class="body-copy section-copy">${fmt(c.compliments.body)}</p>
      <div class="compliment-grid" id="cards" aria-label="Things I like about you">${c.compliments.cards
        .map(
          (card, index) => `
        <button class="compliment-card" type="button" aria-pressed="false" aria-label="Reveal compliment ${index + 1}">
          <span class="compliment-icon" aria-hidden="true">${esc(card.icon)}</span>
          <span class="compliment-title">${fmt(card.title)}</span>
          <span class="compliment-copy">${fmt(card.text)}</span>
        </button>`,
        )
        .join('')}
      </div>
      <div class="tiny-caption"><span aria-hidden="true">✦</span> not trying to flatter you. just being honest <span aria-hidden="true">✦</span></div>
    </section>`,

    letter: `
    <section class="slide slide-balloon" aria-labelledby="balloonTitle">
      <p class="eyebrow">${esc(c.letter.eyebrow)}</p>
      ${title('balloonTitle', c.letter.heading, c.letter.emphasis, true)}
      ${photo(c.letter.image)}
      <button class="proposal-envelope" id="balloon" type="button" aria-label="Open the little letter"><span aria-hidden="true">💌</span></button>
      <div class="balloon-reveal" id="balloonReveal" hidden>
        <span aria-hidden="true">♡</span>
        <p>${fmt(c.letter.reveal)}</p>
      </div>
      <p class="instruction" id="balloonHint">${fmt(c.letter.body)}</p>
    </section>`,

    game: `
    <section class="slide slide-game" id="gameSlide" aria-labelledby="gameTitle">
      <p class="eyebrow">${esc(c.game.eyebrow)}</p>
      ${title('gameTitle', c.game.heading, c.game.emphasis, true)}
      <p class="body-copy section-copy">${fmt(c.game.body)}</p>
      <div class="game-score"><span id="caught">0</span><span class="score-divider">/</span><span>10</span><span class="score-label">collected</span></div>
      <div class="game-area" id="game" aria-label="Catch little floating hearts here"></div>
      <p class="game-message" id="gameMessage" aria-live="polite">Catch the little hearts.</p>
    </section>`,

    scratch: `
    <section class="slide" aria-labelledby="scratchTitle">
      <p class="eyebrow">${esc(c.scratch.eyebrow)}</p>
      ${title('scratchTitle', c.scratch.heading, c.scratch.emphasis, true)}
      <p class="body-copy section-copy">${fmt(c.scratch.body)}</p>
      <div class="scratch-card">
        <div class="scratch-message" id="scratchMessage">${fmt(c.scratch.line1)}<br><span>${fmt(c.scratch.line2)}</span></div>
        <canvas id="scratchCanvas" width="560" height="320" aria-label="Scratch this card to reveal a personal note"></canvas>
      </div>
      <p class="instruction">Use your finger or mouse to scratch the note</p>
    </section>`,

    gallery: `
    <section class="slide" aria-labelledby="galleryTitle">
      <p class="eyebrow">${esc(c.gallery.eyebrow)}</p>
      ${title('galleryTitle', c.gallery.heading, c.gallery.emphasis, false)}
      <p class="body-copy section-copy">${fmt(c.gallery.body)}</p>
      <div class="gallery gallery--${c.gallery.layout}" id="gallery">${c.gallery.items
        .map((item, index) => {
          const url = esc(resolveImage(item.image));
          const alt = esc(altFor(item.image, item.caption, index));
          return `
        <button class="gallery-button" type="button" aria-label="View photo ${index + 1}: ${alt}" data-full="${url}" data-label="${alt}">
          <img src="${url}" alt="${alt}" loading="lazy" decoding="async" style="object-position:${item.focalX}% ${item.focalY}%">
          <span>${item.caption.trim() ? esc(item.caption) : 'little lovely thing'}</span>
        </button>`;
        })
        .join('')}
      </div>
      <div class="tiny-caption">${fmt(c.gallery.caption)} <span aria-hidden="true">♡</span></div>
    </section>`,

    notes: `
    <section class="slide" aria-labelledby="notesTitle">
      <p class="eyebrow">${esc(c.notes.eyebrow)}</p>
      ${title('notesTitle', c.notes.heading, c.notes.emphasis, false)}
      <p class="body-copy section-copy">${fmt(c.notes.body)}</p>
      <div class="envelopes" id="notes">${c.notes.notes
        .map((_n, index) => `<button class="envelope-button" type="button" aria-label="Open personal note ${index + 1}" aria-pressed="false">✉</button>`)
        .join('')}</div>
      <div class="note-reveal" id="noteReveal" aria-live="polite">There’s no rush. Read these whenever you like.</div>
    </section>`,

    meter: `
    <section class="slide slide-meter" aria-labelledby="meterTitle">
      <p class="eyebrow">${esc(c.meter.eyebrow)}</p>
      ${title('meterTitle', c.meter.heading, c.meter.emphasis, true)}
      <div class="meter" id="meter" aria-live="polite" aria-label="The care behind this note">♡</div>
      <p class="meter-copy" id="meterCopy">${fmt(c.meter.body)}</p>
      <button class="button button-primary" id="measure" type="button">A little reassurance <span aria-hidden="true">♡</span></button>
      <button class="button button-light" id="goToProposal" type="button">Take me to the question <span aria-hidden="true">→</span></button>
    </section>`,

    finale: `
    <section class="slide slide-finale proposal-finale" aria-labelledby="finalTitle">
      <div class="final-sparkle" aria-hidden="true">✦</div>
      <div class="final-heart" aria-hidden="true">♡</div>
      <p class="eyebrow">${esc(c.finale.eyebrow)}</p>
      ${title('finalTitle', c.finale.heading, c.finale.emphasis, true)}
      <p class="final-copy">${fmt(c.finale.body)}</p>
      <p class="signature">${fmt(c.finale.signature)}</p>
      <div class="proposal-answers" role="group" aria-label="Your answer">
        <button class="button button-primary" id="proposalYes" type="button">${esc(c.finale.yesLabel)}</button>
        <button class="button button-light" id="proposalMaybe" type="button">${esc(c.finale.maybeLabel)}</button>
        <button class="button button-light proposal-no" id="proposalNo" type="button">${esc(c.finale.noLabel)}</button>
      </div>
      <p class="proposal-response" id="proposalResponse" role="status" aria-live="polite" hidden></p>
      <button class="text-button" id="lastNote" type="button">Whatever you decide, it’s okay <span aria-hidden="true">→</span></button>
    </section>`,

    last: `
    <section class="slide slide-last" aria-labelledby="lastTitle">
      <div class="last-sticker" aria-hidden="true">💌</div>
      <p class="eyebrow">${esc(c.last.eyebrow)}</p>
      ${title('lastTitle', c.last.heading, c.last.emphasis, true)}
      <p class="body-copy">${fmt(c.last.body)}</p>
      <p class="signature">${signature(c.last.signature, fmt)}</p>
      <p class="creator-credit">${esc(CREATOR_CREDIT)}</p>
      <button class="button button-primary" id="replay" type="button">Read the note again <span aria-hidden="true">↺</span></button>
    </section>`,
  };

  const slides = resolveSectionOrder(cfg.layout)
    .filter((s) => !s.hidden)
    .map((s) => sections[s.id])
    .join('\n');

  return `
  <div class="intro" id="intro" aria-label="A personal note for ${esc(name)}">
    <div class="intro-sparkle" aria-hidden="true">✦</div>
    <p class="eyebrow">${esc(c.intro.eyebrow)}</p>
    <div class="intro-heart" aria-hidden="true">♡</div>
    <h1>${fmt(c.intro.title)}</h1>
    <p class="intro-copy">${fmt(c.intro.copy)}</p>
    <button class="button button-primary" id="start" type="button"><span>${esc(c.intro.button)}</span><span aria-hidden="true">→</span></button>
    <p class="quiet-hint">${fmt(c.intro.hint)}</p>
    <p class="creator-credit intro-credit">${esc(CREATOR_CREDIT)}</p>
  </div>

  <header class="topbar" id="topbar" aria-label="Little note controls">
    <div class="brand-mark"><span class="brand-dot" aria-hidden="true">♡</span><span>A little note for <span class="selected-name">${esc(name)}</span></span></div>
    <div class="music-control">
      <button class="icon-button" id="musicBtn" type="button" aria-label="Open song list" aria-expanded="false" aria-controls="songMenu" title="Choose a song"><span aria-hidden="true">♫</span><span>Music</span></button>
      <div class="song-menu" id="songMenu" hidden>
        <div class="song-menu-head">
          <div><p class="song-menu-kicker">A LITTLE SOUNDTRACK</p><p class="now-playing" id="nowPlaying">Choose a song</p></div>
          <button class="song-close" id="closeSongMenu" type="button" aria-label="Close song list">×</button>
        </div>
        <ul class="song-list" id="playlist" aria-label="Songs for this note"><li class="song-empty">Loading songs…</li></ul>
        <p class="song-status" id="songStatus" aria-live="polite">Tap any song to play it.</p>
        <div class="song-menu-actions">
          <button class="music-action" id="musicToggle" type="button" disabled>Pause song</button>
        </div>
      </div>
    </div>
  </header>

  <div class="progress-track" id="progressTrack" aria-hidden="true" hidden><span id="progressBar"></span></div>

  <main class="slides" id="slides" aria-label="A little note for ${esc(name)}" tabindex="0" hidden>
${slides}
  </main>

  <nav class="story-controls" id="storyControls" aria-label="Proposal note navigation" hidden>
    <button class="nav-button" id="prev" type="button" aria-label="Previous page">←</button>
    <div class="story-progress">
      <div class="page-count"><span id="currentPage">01</span><span class="count-divider">/</span><span id="pageTotal">11</span></div>
      <div class="page-dots" id="pageDots" aria-label="Choose a page"></div>
    </div>
    <button class="nav-button nav-next" id="next" type="button" aria-label="Next page">→</button>
  </nav>

  <div class="lightbox" id="lightbox" role="dialog" aria-modal="true" aria-label="Photo preview" hidden>
    <button class="overlay-close" id="closeLightbox" type="button" aria-label="Close image">×</button>
    <img id="lightboxImage" alt="">
  </div>

  <audio id="bgm" loop preload="none"></audio>`;
}

/** "with a little courage, — Name" -> text, then the dash part in <strong>, as in the original page. */
function signature(value: string, fmt: (s: string) => string): string {
  const at = value.indexOf('—');
  if (at < 0) return fmt(value);
  return `${fmt(value.slice(0, at))}<strong>${fmt(value.slice(at))}</strong>`;
}
