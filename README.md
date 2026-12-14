# Gift Draw 🎁

An online Christmas gift-matching game, hosted by **Pip**, the gift-box mascot.
Everyone draws a folded paper from Pip's 3D box. Matching numbers buy gifts for each other.
With an odd number of players, one trio gifts in a circle.

## Run it

```
node server.js
```

Open http://localhost:3000 (set `PORT` to change). Needs Node 16+ and no `npm install`.
Deploy anywhere that runs Node.

## What's where

| Path | What it is |
|---|---|
| `server.js` | Rooms, the draw and live updates (Server-Sent Events). Also serves `public/`. |
| `public/index.html` | Page shell |
| `public/css/styles.css` | All styling, responsive from phones to wide screens |
| `public/js/app.js` | Screens, state, the reveal sequence, toasts and Pip's speech bubble |
| `public/js/scene.js` | The Three.js scene: Pip as a velvet box, slips, snow, sparkles |
| `public/js/pip.js` | Pip mascot and logo mark as SVG (moods: happy, joy, wow, sleepy) |
| `public/js/fx.js` | Synthesized sounds (no audio files) and confetti |
| `public/img/` | Exported Pip artwork |
| `public/vendor/` | Three.js r170 (MIT), stored locally so the game doesn't rely on a CDN |

## Notes

- If a device has no WebGL, the game uses the 2D Pip illustration and a paper grid instead.
- On slow devices, the 3D scene lowers its quality (resolution, then shadows and snow).
- The game respects `prefers-reduced-motion`, and sound can be muted from the top bar.
- Fonts come from Google Fonts (Fredoka and Nunito, SIL Open Font License), with system font fallbacks.
