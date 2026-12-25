# 🧱 Letter Breaker 3D (Arknoid 3D)

A modern 3D makeover of [Letter Breaker](https://github.com/tomerr/arknoid), rebuilt in **Cocos Creator 4** (via the official Cocos CLI).

**▶ Play:** https://tomerr.github.io/arknoid-3d/

## What's inside

- Neon 3D arena: extruded bricks that flip in, glossy ball with trail, tilting paddle, particles, confetti, camera sway + celebration dolly
- All 25 levels from the classic game, bosses every 5 levels (they shoot back!), special bricks: explosive 💣, portal 🌀, magnet 🧲, curse ☠️, silver, gold
- Falling power letters: **S** shooting, **G** glue (5s auto-release), **L** extra life (rare!), **N** skip, **P** piercing, **W** wide, **M** multi-ball, **B** big ball
- Collectible **EXTRA** word, Fever Mode, combos, stars + paddle skins, daily challenge
- Autosave/resume, shared leaderboard, music + victory chime from the classic game
- Swipe/tap on mobile, mouse + arrows/space on desktop

Gold and portal bricks are permanent fixtures — they never block finishing a level.

## Develop

```bash
# with the Cocos CLI (https://github.com/cocos/cocos-cli) and its engine set up:
cocos build --project . --platform web-mobile --build-config ./build-config.json
# output lands in build/web-mobile; copy it to docs/ for GitHub Pages
```

Game code lives in `assets/scripts/Game.ts` (single component, procedural scene + UI).
The classic 2D game remains at https://tomerr.github.io/arknoid/
