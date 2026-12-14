# Gift Draw 🎁

An online Christmas gift-matching game, hosted by **Pip**, the gift-box mascot.
Everyone draws a folded paper from Pip's 3D box. Matching numbers buy gifts for each other.
With an odd number of players, one trio gifts in a circle.

## Run it

```
node server.js
```

Open http://localhost:3000 (set `PORT` to change). Needs Node 16+ and no `npm install`.

## Deploy

Import the repository into Vercel. There is no database and nothing to configure: it serves `public/`.
Any other static host works too.

## How players connect

The host's browser holds the room, and the others connect to it directly (WebRTC, via
[PeerJS](https://peerjs.com)). PeerJS's free public service introduces them to each other.

- The host needs to keep the page open. Reloading it is fine; closing the room ends it.
- Some strict networks block direct connections. Switching between Wi-Fi and mobile data can help.
- If the PeerJS service is down, nobody can create or join rooms.
- The host's device holds every number, so a technically minded host could look them up.

## What's where

| Path | What it is |
|---|---|
| `server.js` | Serves `public/` for local play |
| `public/js/game.js` | Rooms and the draw (runs in the host's browser) |
| `public/js/net.js` | Connects the players to the host |
| `public/index.html` | Page shell |
| `public/css/styles.css` | All styling, responsive from phones to wide screens |
| `public/js/app.js` | Screens, state, the reveal sequence, toasts and Pip's speech bubble |
| `public/js/scene.js` | The Three.js scene: Pip as a velvet box, slips, snow, sparkles |
| `public/js/pip.js` | Pip mascot and logo mark as SVG (moods: happy, joy, wow, sleepy) |
| `public/js/fx.js` | Synthesized sounds (no audio files) and confetti |
| `public/img/` | Exported Pip artwork |
| `public/vendor/` | Three.js r170 and PeerJS 1.5.5 (both MIT), stored locally so the game doesn't rely on a CDN |

## Notes

- If a device has no WebGL, the game uses the 2D Pip illustration and a paper grid instead.
- On slow devices, the 3D scene lowers its quality (resolution, then shadows and snow).
- The game respects `prefers-reduced-motion`, and sound can be muted from the top bar.
- Fonts come from Google Fonts (Fredoka and Nunito, SIL Open Font License), with system font fallbacks.
