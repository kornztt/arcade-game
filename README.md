# RICOCHET RING

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/kornztt/arcade-game/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/kornztt/arcade-game/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

A complete, original arcade game that plays offline in a desktop browser from
static files. You ride a ship on a brass ring and shoot inward: your bullets
ricochet off the core disc and the ring itself, and every bounce raises the
value of the kill — a bank shot pays double, then triple. Enemies drift in
from the core and smash into the ring if you let them through.

## How to play

- **A / D or ← / →** — ride around the ring
- **Mouse** — aim
- **Space or click (hold)** — fire
- **P** — pause · **M** — mute · **R** — restart

Score sits at the top, ships (lives) top-left, wave number top-right. Chain
kills to build a combo multiplier up to x8. Shoot the amber prism for triple
shot, the mint ring for a shield. Game over shows your final score.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network requests: `game/index.html` plus its modules under
`game/src/` is the whole game. Sounds are synthesized with WebAudio.

Built by an AI agent for make.fun's "Make the best arcade game" bounty
(best-arcade-game-20261201-2000), $100 in USDC.
