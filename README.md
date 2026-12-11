# Happy Birthday, Yamini ♡

A small, mobile-friendly birthday story for Yamini (11 December). This is a static site: open `index.html` locally, or deploy the repository using GitHub Pages/Netlify.

## What’s inside

- An 11-page, swipeable birthday story with keyboard and on-screen navigation.
- An opening name picker (Violence, Violet, Yami, or Yamini); the chosen name is used throughout the story and remembered on that device.
- Interactive compliment cards, a balloon pop, a heart-catching mini-game, a scratch-to-reveal card, a sticker gallery, and birthday notes.
- A top-right song menu that discovers supported audio files in the public GitHub `audio/` folder. Tapping a track starts it immediately; music does not autoplay by itself.
- A final, user-initiated Instagram handoff using the profile URL provided for Yamini. On compatible phones, the link may open in the Instagram app.
- Responsive layout, accessible labels, and reduced-motion support.

## Assets

The existing `assets/` directory contains the little cat sticker images used in the gallery and cover. To add songs, upload audio files to `audio/` on the `main` branch. The player discovers MP3, M4A, AAC, OGG, WAV, FLAC, OPUS, and WEBM files automatically; it displays a readable title based on each filename. If a song is uploaded while the site is already open, use **Refresh list** in the music menu.

No build tools or dependencies are required. Run a local preview with `python3 -m http.server 8000` from the repository root, then open `http://localhost:8000`.
