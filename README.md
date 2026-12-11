# Little Proposal Site ♡

A mobile-friendly, interactive proposal page with a React-powered animated bear mascot. The names shown on the site are controlled from one small file: `names.json`.

## Change the names

Open `names.json` and edit only these three values:

```json
{
  "proposedBy": "Neeraj",
  "proposalFor": "Priya",
  "credits": "Neeraj"
}
```

- `proposedBy`: who is proposing.
- `proposalFor`: who the proposal is for.
- `credits`: who created and coded the website.

Commit the file to `main`. Netlify will rebuild the site, and the updated names will appear in the page title, proposal text, signature and credits. No HTML or JavaScript edits are needed for future name changes.

## What’s inside

- An 11-page, swipeable proposal story with keyboard and on-screen navigation.
- Interactive appreciation cards, a letter reveal, a heart-catching mini-game, a scratch-to-reveal note, a sticker gallery, and personal notes.
- A top-right song menu that discovers supported audio files in the public GitHub `audio/` folder. The opening tap starts the soundtrack; playback can be paused or resumed from the music menu.
- A direct relationship question with three honest choices: yes, I need a little time, or no. Every answer is accepted without pressure.
- Responsive layout, accessible labels, and reduced-motion support.

## Assets

The `assets/` directory contains the little cat sticker images used in the gallery and cover. To add songs, upload audio files to `audio/` on the `main` branch. The player discovers MP3, M4A, AAC, OGG, WAV, FLAC, OPUS, and WEBM files automatically; it displays a readable title based on each filename. If a song is uploaded while the site is already open, use **Refresh list** in the music menu.

## Interactive bear mascot

The mascot is a reusable React + TypeScript client component in `mascot-react/InteractiveMascot.tsx`. It uses Framer Motion for spring-based gaze, head movement, body breathing, reactions and particles, plus GSAP for independent SVG ear micro-movements.

- Mouse tracking uses `Math.atan2`; the pupils and head follow with spring physics.
- Tap/click reactions, blush, bounce, heart particles and floating emotes.
- Random blinking, idle glances, walking, page reactions and drag movement.
- Hide it with × and bring it back with the floating heart.
- Reduced-motion support and no third-party image assets.

## Local development and deployment

```bash
npm install
npm run dev
```

Build and preview:

```bash
npm run build
npm run preview
npm run test:smoke
```

The production build is written to `dist/`. `netlify.toml` runs `npm run build` and publishes that folder. Vite bundles the story interactions and mascot runtimes and copies the original `assets/` and `audio/` folders into the build.

The smoke test exercises the actual page interactions, soundtrack controls, recipient/proposer names, and all three proposal answers.
