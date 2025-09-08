# Pac‑Man PWA (Starter)

An installable Progressive Web App featuring a minimal, self-contained Pac‑Man clone built with HTML5 Canvas and vanilla JavaScript.

## Features
- **Installable** (manifest + service worker)
- **Offline-first** asset caching
- **Keyboard controls** (Arrow keys or WASD)
- **Score, lives, levels** (simple loop)
- **One ghost** with chase/random movement
- **No build tools** — just static files

## Quick Start
1. Download the zip and extract.
2. Serve the folder with any static server (PWA requires `https:` or `http://localhost` for service workers).
   - Python: `python3 -m http.server 5173`
   - Node: `npx serve .`
3. Visit `http://localhost:5173` and play.
4. Click **Install** when prompted, or use your browser’s install menu.
5. On iOS Safari, tap **Share → Add to Home Screen**.

## Files
- `index.html` — game shell + PWA hooks
- `styles.css` — UI styling
- `main.js` — game logic (maze, movement, ghost, scoring)
- `manifest.webmanifest` — PWA manifest
- `service-worker.js` — offline caching
- `icons/` — app icons

## Notes
- This is a starter. Add multiple ghosts, power pellets, fruit, and accurate maze behavior as you iterate.
- All code is self-contained and free to modify.
