# Skylark Ridge Run

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![make.fun rank](https://make.fun/badge/best-flight-game-20261126-0057/ASEP9929/makefun-best-flight-game-01/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![make.fun reward](https://make.fun/badge/best-flight-game-20261126-0057/ASEP9929/makefun-best-flight-game-01/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)

A flight game for the [make.fun best flight game bounty](https://make.fun/bounty/best-flight-game-20261126-0057): fly the Skylark down a winding valley, thread the glowing rings, watch the fuel, and bring her home on the grass strip.

## Play

Serve `game/` with any static server and open it in desktop Chrome — no build step, no network:

```sh
node serve.ts
# then open http://localhost:8080
```

- **↑ / ↓** pitch, **← / →** bank and turn, **Shift** throttle up, **Ctrl** throttle down — or hold the mouse button and steer toward the pointer.
- **1 / 2 / 3** pick a sortie, **P** pause, **R** restart.

## The three sorties

1. **Ridge Ring Run** — eight rings down Skylark Valley in daylight, then land.
2. **Dusk Mail Run** — ten rings at last light, fuel tight, turns tighter.
3. **Storm Rescue** — six rings through the squall in gusting wind, then land.

Fly too slow and she stalls; touch the valley anywhere but the strip and she goes down. A clean ring scores 100, a landing scores 250 plus a bonus for the fuel still in the tanks.

## Layout

- `game/` — the game itself: `index.html` plus one clear job per module under `game/src/` (`config`, `random`, `terrain`, `plane`, `rings`, `input`, `audio`, `render`, `shots`, `main`). No libraries, no network requests, all sound synthesised live with WebAudio.
- `screenshots/` — three renders of the game's own code: mid-flight (cover), the title screen, and a landing.
- `main.ts` — the entrypoint: copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

## License

MIT — see [LICENSE](LICENSE).
