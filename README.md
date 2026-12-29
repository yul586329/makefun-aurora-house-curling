# makefun-aurora-house-curling

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/yul586329/makefun-aurora-house-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/yul586329/makefun-aurora-house-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

Aurora House Curling — a complete top-down curling game in the browser: you skip Crimson against
the Glacier AI over 4 ends, 8 stones each. Draw around guards, freeze to
the shot stone, or call the take-out — then sweep (hold S) to stretch your
stone long and straight. The hammer throws last, scoring hands it over,
and a tied match plays an extra end.

- **Aim** with the mouse (←/→ for fine adjustments)
- **Weight** with ↑/↓, or hold SPACE / mouse and release to deliver
- **Turn** with A/D — in-turn and out-turn curl opposite ways, late
- **Sweep** by holding S, SPACE or the mouse while the stone runs:
  brushing cuts friction and curl and polishes a visible trail in the ice
- 1/2/3 set Club / Provincial / World ice, P pauses, M mutes, R restarts

The Glacier skip reads the house and tests candidate draws, guards and
take-outs on the same physics before calling its shot. Every sound —
granite rumble, take-out clack, brush swish — is synthesised live.

## Run it

Serve `game/` with any static server and open it in a desktop browser:

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

No network requests, no build step, no dependencies. Screenshot scenes:
`?shot=play|aim|sweep|end&seed=1`.

## Hand-in

`node main.ts` (Node 22) copies `game/` and `screenshots/` to the output
directory (`MAKEFUN_OUTPUT_DIR` locally, `/output` in the grader) and
writes `dossier.json` with the vendored make.fun library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Source layout: `game/src/config.js` (rink and tuning), `physics.js`
(sliding, curl, collisions, scoring), `ai.js` (the Glacier skip),
`render.js` (ice, stones, brush trails, scoreboard), `audio.js`
(synthesised sound), `main.js` (match flow and input).

MIT licensed. An original game — its own teams, rink, art and sounds.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>
