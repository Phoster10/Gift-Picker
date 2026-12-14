# Gift Draw 🎁

An online Christmas gift-matching game, hosted by **Pip**, the gift-box mascot.
Everyone draws a folded paper from Pip's 3D box. Matching numbers buy gifts for each other.
With an odd number of players, one trio gifts in a circle.

## Run it

```
node server.js
```

Open http://localhost:3000 (set `PORT` to change). Needs Node 18+ and no `npm install`.
Locally, rooms are kept in memory.

## Deploy to Vercel

Vercel's functions don't share memory, so rooms are stored in Upstash Redis.

1. Import this repository into Vercel. No build settings are needed.
2. In the project, open **Storage**, add **Upstash for Redis** and connect it to the project.
   This sets `KV_REST_API_URL` and `KV_REST_API_TOKEN`.
3. Redeploy so the new variables take effect.

Each open tab asks for updates every 1 to 3 seconds, which counts against your Vercel and
Upstash usage limits. Hidden tabs stop asking.

## What's where

| Path | What it is |
|---|---|
| `server.js` | Local server: serves `public/` and the game API |
| `api/[action].js` | The same game API as a Vercel function |
| `lib/game.js` | Rooms and the draw |
| `lib/store.js` | Room storage: Upstash Redis, or memory when running locally |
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
