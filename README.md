# Fretlab – guitar scale trainer

A visual, guided web app for learning and practicing guitar scales, with a synthesized backing band to play over. Works on desktop and phones.

## Run locally

There's no build step. Serve the `static/` folder with any static file server, for example:

```sh
npx serve static               # http://localhost:3000
```

Opening `index.html` straight from disk mostly works, but the service worker (offline mode) needs it to be served over http(s).

## Deploy to GitHub Pages

The app is fully static, so GitHub Pages serves the `static/` folder directly. `.github/workflows/pages.yml` publishes it on every push to `main`. In the repo, go to **Settings → Pages → Source** and pick **GitHub Actions**. The site is then at `https://<user>.github.io/<repo>/`.

## Features

- **12 scales**: major/minor pentatonic, blues, major, natural/harmonic/melodic minor, and all the modes, in any key.
- **Fretboard** colour-coded by root / 3rd / 5th, with note-name, interval, or dots-only labels. Tap a note to hear it.
- **Positions**: the 5 classic pentatonic boxes, and 3-notes-per-string shapes for 7-note scales. The board zooms in to the selected position.
- **Practice**: press Play for a count-in, then follow the glowing note (the dashed ring is the next one). Patterns: up & down, 3rds, groups of 3 and 4. Guide speed is quarters, eighths, or off for free jamming.
- **Routes** for connecting the shapes: *One box*; *Box by box* (the pattern in each box up the neck and back, with the next box fading in before the move); *Across the neck* (one diagonal run from the lowest box to the highest, moving to the next box every string or two). On phones the board scrolls to follow the guide.
- **Backing tracks** matched to each scale (pop, 12-bar blues, ii–V–I, modal vamps…) in rock, shuffle, funk, ballad or drone grooves. There's a mixer and tap tempo. The current chord's tones get a ring on the board.
- **Quiz**: find each interval on an unlabelled (or completely blank) neck.
- Left-handed mode, settings saved locally, installable as a PWA, works offline after the first load.

## Layout

```
static/index.html    page
static/css/style.css styles (mobile-first)
static/js/theory.js  notes, scales, positions, chords, progressions
static/js/audio.js   Web Audio engine: drums, bass, keys, plucked strings, scheduler
static/js/fretboard.js SVG fretboard
static/js/app.js     UI state, practice guide, quiz
```
