# Happy Birthday, Yamini ♡

A small, mobile-friendly birthday story for Yamini (11 December), with a React-powered animated bear mascot. Vite bundles the mascot for the static website; Netlify is configured to publish the production build from `dist/`.

## What’s inside

- An 11-page, swipeable birthday story with keyboard and on-screen navigation.
- An opening name picker (Violence, Violet, Yami, or Yamini); the chosen name is used throughout the story and remembered on that device.
- Interactive compliment cards, a balloon pop, a heart-catching mini-game, a scratch-to-reveal card, a sticker gallery, and birthday notes.
- A top-right song menu that discovers supported audio files in the public GitHub `audio/` folder. Tapping a track starts it immediately; music does not autoplay by itself.
- A final, user-initiated Instagram handoff using the profile URL provided for Yamini. On compatible phones, the link may open in the Instagram app.
- Responsive layout, accessible labels, and reduced-motion support.

## Assets

The existing `assets/` directory contains the little cat sticker images used in the gallery and cover. To add songs, upload audio files to `audio/` on the `main` branch. The player discovers MP3, M4A, AAC, OGG, WAV, FLAC, OPUS, and WEBM files automatically; it displays a readable title based on each filename. If a song is uploaded while the site is already open, use **Refresh list** in the music menu.

## Interactive bear mascot

The mascot is a reusable React + TypeScript client component in \`mascot-react/InteractiveMascot.tsx\`. It uses Framer Motion for spring-based gaze, head movement, body breathing, reactions and particles, plus GSAP for independent SVG ear micro-movements.

### Features

- State machine: \`IDLE\`, \`TRACKING\`, \`CURIOUS\`, \`INTERACTIVE\`, and \`WANDERING\`.
- Mouse tracking uses \`Math.atan2\`; the pupils and head follow with spring physics.
- Close cursor proximity causes a curious lean; fast movement widens the eyes and points a paw.
- Tap/click reactions, blush, bounce, heart particles and floating emotes.
- Random blinking, idle glances, tiny ear movements, walking and scroll/page reactions.
- Drag the mascot around the viewport. Hide it with × and bring it back with the floating heart.
- Appearance variants: \`classic\`, \`sweetheart\` (bow), and \`sleepyhead\` (sleep cap).
- Reduced-motion support and no third-party image assets.

### Use it in another React / Next.js project

Install the runtime packages:

\`\`\`bash
npm install framer-motion gsap
\`\`\`

Copy \`mascot-react/InteractiveMascot.tsx\` and \`mascot-react/mascot.css\` into your project, then import the stylesheet from your app's global CSS or component entry:

\`\`\`tsx
'use client';

import InteractiveMascot from '@/components/InteractiveMascot';
import '@/components/mascot.css';

export default function Page() {
  return <InteractiveMascot variant="sweetheart" />;
}
\`\`\`

Supported variants: \`classic\`, \`sweetheart\`, and \`sleepyhead\`. The component defaults to \`classic\`.

### Trigger it from other page elements

The component exposes a small browser API after it mounts:

\`\`\`js
window.YaminiMascot?.react('success');
window.YaminiMascot?.react('love');
window.YaminiMascot?.setMood('thinking', 'hmm, one tiny thought...');
window.YaminiMascot?.say('hello there ♡');
window.YaminiMascot?.hide();
window.YaminiMascot?.show();
\`\`\`

You can also dispatch a custom event without importing the component:

\`\`\`js
window.dispatchEvent(new CustomEvent('yamini-mascot:react', {
  detail: { mood: 'celebrate', message: 'you did it!!' }
}));
\`\`\`

### Local development and deployment

This repository's original birthday page is static HTML. It now uses Vite to bundle only the React mascot while preserving the existing story and classic \`script.js\` behavior.

\`\`\`bash
npm install
npm run dev
\`\`\`

Create the production site with:

\`\`\`bash
npm run build
npm run preview
\`\`\`

The production build is written to \`dist/\`. \`netlify.toml\` is configured to run \`npm run build\` and publish that folder. The Vite config copies the original \`assets/\`, \`audio/\`, \`script.js\`, icons and stylesheet into the build so the existing gallery and music player continue to work.

This is a React client component and can be imported into a Next.js app. The current birthday website itself has not been migrated to Next.js; Vite is used here to preserve the existing static site and its interactions.


### Static-host fallback

`mascot-fallback.js` and `mascot-fallback.css` provide a full interactive native-SVG runtime only when the React mount has not appeared after 1.2 seconds. It has its own spring-based eye/head tracking, proximity curiosity, fast-pointer pointing, random blinking and idle glances, drag and wander movement, contextual reactions to the birthday slides and controls, emotional face/arm poses, heart particles, speech bubbles and floating emotes. This keeps the mascot alive even on hosts that serve the source HTML without running the Vite build. If React mounts later, the fallback removes itself automatically. Both fallback files are copied into the production `dist/` output.
